"""
Orchestrates expiry risk + demand forecast + discount optimizer
and returns a clean list of suggestions for the owner dashboard.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'ml'))
# When running inside Flask: 'app.ml.demand_forecast' etc. are importable directly.
# The sys.path insert above is a fallback for standalone scripts.

from app.postgresdb.postgres import engine
from sqlalchemy import text


def _risk_level(score: float) -> str:
    if score >= 0.8: return 'critical'
    if score >= 0.6: return 'high'
    if score >= 0.3: return 'medium'
    return 'low'


def get_discount_suggestions(store_id: str) -> list[dict]:
    """
    Main entry point called by the Flask route.
    Returns suggestion dicts for the owner dashboard.
    """
    batches = _load_at_risk_batches(store_id)
    if not batches:
        return []

    # try:
    #     from expiry_risk_model import predict_expiry_risk
    #     risk_df = predict_expiry_risk(store_id=store_id)
    #     model_available = not risk_df.empty
    # except (FileNotFoundError, Exception):
    #     model_available = False
    #     risk_df = None
    model_available = False
    if not model_available:
        return _rule_based_suggestions(batches, store_id)

    from demand_forecast    import forecast_demand
    from discount_optimizer import BatchDiscountInput, recommend_discounts

    risk_map = {
        str(r['batch_id']): float(r['risk_score'])
        for r in risk_df.to_dict('records')
    }

    suggestions = []
    for b in batches:
        batch_id   = str(b['batch_id'])
        product_id = str(b['product_id'])
        risk_score = risk_map.get(batch_id, 0.5)

        if risk_score < 0.25:
            continue

        horizon = max(1, int(b['days_to_expiry']))
        try:
            demand         = forecast_demand(store_id, product_id, horizon_days=horizon)
            forecast_units = demand['total_forecast_units']
            avg_daily      = demand['avg_daily_forecast']
        except Exception:
            avg_daily      = float(b.get('avg_daily_units', 0))
            forecast_units = avg_daily * horizon

        batch_input = BatchDiscountInput(
            batch_id                 = batch_id,
            product_id               = product_id,
            store_id                 = store_id,
            qty_remaining            = int(b['qty_remaining']),
            days_to_expiry           = int(b['days_to_expiry']),
            base_price               = float(b['base_price']),
            cost_price               = float(b['cost_price']),
            avg_daily_units          = avg_daily,
            forecast_units_in_window = forecast_units,
            risk_score               = risk_score,
            current_discount         = float(b.get('current_discount', 0)),
            perishability            = int(b.get('perishability', 3)),
            gross_margin_pct         = (
                (float(b['base_price']) - float(b['cost_price'])) / float(b['base_price'])
            ),
            category                 = str(b.get('category', 'other')),
        )

        recs = recommend_discounts([batch_input])
        rec  = recs[0]
        sale_price = round(float(b['base_price']) * (1 - rec.recommended_discount_pct / 100), 2)

        suggestions.append({
            'batch_id':               batch_id,
            'store_id':               store_id,
            'product_id':             product_id,
            'product_name':           b['product_name'],
            'category':               b['category'],
            'expiry_date':            b['expiry_date'].isoformat(),
            'days_to_expiry':         int(b['days_to_expiry']),
            'qty_remaining':          int(b['qty_remaining']),
            'base_price':             float(b['base_price']),
            'cost_price':             float(b['cost_price']),
            'current_discount':       float(b.get('current_discount', 0)),
            'risk_score':             round(risk_score, 3),
            'risk_level':             _risk_level(risk_score),
            'ml_suggested_discount':  rec.recommended_discount_pct,
            'ml_suggested_qty':       rec.qty_to_discount,
            'expected_units_sold':    rec.expected_units_sold,
            'expected_revenue':       rec.expected_revenue,
            'expected_profit':        rec.expected_profit,
            'expected_waste_qty':     rec.expected_waste_qty,
            'strategy':               rec.strategy,
            'reasoning':              rec.reasoning,
            'sale_price_at_discount': sale_price,
        })

    suggestions.sort(key=lambda x: x['risk_score'], reverse=True)
    _save_predictions(suggestions, store_id)
    return suggestions


def _load_at_risk_batches(store_id: str) -> list[dict]:
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT
                arb.*,
                COALESCE(psr.avg_daily_units,   0) AS avg_daily_units,
                COALESCE(psr.stddev_daily_units, 0) AS stddev_daily_units,
                COALESCE(psr.days_observed,      0) AS days_observed
            FROM at_risk_batches arb
            LEFT JOIN product_sell_rate psr
                   ON psr.store_id   = arb.store_id
                  AND psr.product_id = arb.product_id
            WHERE arb.store_id = :sid
        """), {'sid': store_id}).fetchall()
    return [dict(r._mapping) for r in rows]


def _rule_based_suggestions(batches: list[dict], store_id: str) -> list[dict]:
    from discount_optimizer import get_rule_based_discount

    suggestions = []
    for b in batches:
        days = int(b['days_to_expiry'])
        qty  = int(b['qty_remaining'])
        risk = max(0.0, min(1.0, 1 - days / 30))
        disc, strategy = get_rule_based_discount(days, risk)
        if disc == 0:
            continue
        sale_price = round(float(b['base_price']) * (1 - disc / 100), 2)
        suggestions.append({
            'batch_id':               str(b['batch_id']),
            'store_id':               store_id,
            'product_id':             str(b['product_id']),
            'product_name':           b['product_name'],
            'category':               b['category'],
            'expiry_date':            b['expiry_date'].isoformat(),
            'days_to_expiry':         days,
            'qty_remaining':          qty,
            'base_price':             float(b['base_price']),
            'cost_price':             float(b['cost_price']),
            'current_discount':       float(b.get('current_discount', 0)),
            'risk_score':             round(risk, 3),
            'risk_level':             _risk_level(risk),
            'ml_suggested_discount':  disc,
            'ml_suggested_qty':       qty,
            'expected_units_sold':    None,
            'expected_revenue':       None,
            'expected_profit':        None,
            'expected_waste_qty':     None,
            'strategy':               strategy,
            'reasoning':              f'Rule-based: {days} days to expiry.',
            'sale_price_at_discount': sale_price,
        })

    suggestions.sort(key=lambda x: x['risk_score'], reverse=True)
    return suggestions


def _save_predictions(suggestions: list[dict], store_id: str):
    if not suggestions:
        return
    with engine.begin() as conn:
        for s in suggestions:
            conn.execute(text("""
                INSERT INTO predictions
                    (id, batch_id, store_id, product_id,
                     prediction_type, predicted_value, features_snapshot)
                VALUES
                    (uuid_generate_v4(), :batch_id::UUID, :store_id,
                     :product_id::UUID, 'discount', :value,
                     :features::JSONB)
            """), {
                'batch_id':   s['batch_id'],
                'store_id':   store_id,
                'product_id': s['product_id'],
                'value':      s['ml_suggested_discount'],
                'features':   f'{{"risk": {s["risk_score"]}, "strategy": "{s["strategy"]}"}}'
            })