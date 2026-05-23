"""
Determines the optimal discount % for each at-risk batch.

Two-tier approach:
  1. Rule-based  — for critical batches (expiring ≤ 2 days or risk ≥ 0.85)
                   Fast, interpretable, no solver needed.
  2. LP optimizer — for everything else. Picks the discount tier that
                   maximises profit (revenue - COGS - waste loss).

Compatible with:
  - category stored as TEXT string ('dairy', 'produce', etc.)
  - No dependency on any database — pure computation from inputs
"""

from __future__ import annotations
from dataclasses import dataclass
import numpy as np

try:
    import pulp
except ImportError:
    raise ImportError("Install pulp: pip install pulp")


# ─────────────────────────────────────────────────────────────
# INPUT / OUTPUT DATA CLASSES
# ─────────────────────────────────────────────────────────────

@dataclass
class BatchDiscountInput:
    batch_id:                 str
    product_id:               str
    store_id:                 str
    qty_remaining:            int
    days_to_expiry:           int
    base_price:               float
    cost_price:               float
    avg_daily_units:          float   # baseline demand with no discount
    forecast_units_in_window: float   # total forecasted demand for remaining days
    risk_score:               float   # 0-1 from expiry_risk_model
    current_discount:         float   # discount % already applied (floor)
    perishability:            int     # 1 (low) – 5 (very perishable)
    gross_margin_pct:         float   # (base_price - cost_price) / base_price
    category:                 str = 'other'  # text category name


@dataclass
class DiscountRecommendation:
    batch_id:                 str
    recommended_discount_pct: float
    qty_to_discount:          int
    expected_units_sold:      float
    expected_revenue:         float
    expected_profit:          float   # can be negative — still better than full waste
    expected_waste_qty:       float
    strategy:                 str     # 'aggressive' | 'moderate' | 'light' | 'none'
    reasoning:                str


# ─────────────────────────────────────────────────────────────
# PRICE ELASTICITY  (demand boost per 10% discount)
# Keys match the category TEXT values stored in PostgreSQL.
# ─────────────────────────────────────────────────────────────

CATEGORY_ELASTICITY: dict[str, float] = {
    'dairy':    1.25,   # moderate — milk, yoghurt, cheese
    'produce':  1.40,   # high     — fruits, vegetables
    'bakery':   1.20,   # moderate — bread, pastries
    'cooked':   1.30,   # moderate-high — restaurant dishes, ready meals
    'packaged': 1.15,   # lower    — brand loyalty dampens response
    'beverage': 1.10,   # lower    — beverages
    'meat':     1.35,   # high     — customers are very price-sensitive
    'other':    1.20,   # default
}

DEFAULT_ELASTICITY = 1.20   # fallback for unknown categories


def _get_elasticity(category: str) -> float:
    return CATEGORY_ELASTICITY.get(category.lower().strip(), DEFAULT_ELASTICITY)


def estimate_demand_at_discount(
    base_demand: float,
    discount_pct: float,
    elasticity: float,
) -> float:
    """
    Demand boost model: each additional 10% discount multiplies
    demand by `elasticity`.
    e.g. elasticity=1.3, discount=20% → demand × 1.3² = 1.69×
    """
    if base_demand <= 0:
        return 0.0
    steps = discount_pct / 10.0
    return base_demand * (elasticity ** steps)


# ─────────────────────────────────────────────────────────────
# RULE-BASED TIERS  (fast path for critical batches)
# ─────────────────────────────────────────────────────────────

# (days_to_expiry_max, risk_score_min, discount_pct, strategy)
DISCOUNT_TIERS: list[tuple[int, float, float, str]] = [
    (1,  0.0,  70.0, 'aggressive'),  # expiring tomorrow
    (2,  0.8,  60.0, 'aggressive'),  # critical risk, 2 days
    (3,  0.6,  50.0, 'aggressive'),  # high risk, 3 days
    (5,  0.6,  40.0, 'aggressive'),  # high risk, 5 days
    (7,  0.5,  30.0, 'moderate'),    # medium risk, 1 week
    (14, 0.4,  20.0, 'moderate'),    # medium risk, 2 weeks
    (30, 0.3,  15.0, 'light'),       # low risk, 1 month
    (60, 0.3,  10.0, 'light'),       # low risk, 2 months
]


def get_rule_based_discount(days_to_expiry: int, risk_score: float) -> tuple[float, str]:
    """
    Returns (discount_pct, strategy) using the rule table.
    Returns (0.0, 'none') when no rule matches.
    """
    for max_days, min_risk, discount, strategy in DISCOUNT_TIERS:
        if days_to_expiry <= max_days and risk_score >= min_risk:
            return discount, strategy
    return 0.0, 'none'


# ─────────────────────────────────────────────────────────────
# LP OPTIMIZER
# ─────────────────────────────────────────────────────────────

DISCOUNT_OPTIONS: list[float] = [0, 10, 15, 20, 25, 30, 35, 40, 50, 60, 70]


def _strategy_label(discount_pct: float) -> str:
    if discount_pct >= 50: return 'aggressive'
    if discount_pct >= 25: return 'moderate'
    if discount_pct >  0:  return 'light'
    return 'none'


def optimize_discount_lp(batch: BatchDiscountInput) -> DiscountRecommendation:
    """
    Picks the discount tier that maximises:
        profit = revenue - COGS - waste_loss

    where:
        revenue    = units_sold × sell_price
        COGS       = units_sold × cost_price
        waste_loss = units_wasted × cost_price

    Constraints:
        - Exactly one discount tier chosen (binary LP)
        - discount_pct ≥ current_discount (can't remove existing discount)
        - discount_pct ≤ 70% (policy cap)
    """
    elasticity       = _get_elasticity(batch.category)
    days             = max(1, batch.days_to_expiry)
    waste_cost       = batch.cost_price

    candidates = []
    for d_pct in DISCOUNT_OPTIONS:
        if d_pct < batch.current_discount:
            continue   # floor: cannot reduce an existing discount

        sell_price     = batch.base_price * (1.0 - d_pct / 100.0)
        boosted_daily  = estimate_demand_at_discount(batch.avg_daily_units, d_pct, elasticity)
        expected_sold  = min(float(batch.qty_remaining), boosted_daily * days)
        expected_waste = max(0.0, batch.qty_remaining - expected_sold)

        revenue    = expected_sold  * sell_price
        cogs       = expected_sold  * batch.cost_price
        waste_loss = expected_waste * waste_cost
        profit     = revenue - cogs - waste_loss

        candidates.append({
            'discount_pct':   d_pct,
            'expected_sold':  expected_sold,
            'expected_waste': expected_waste,
            'revenue':        revenue,
            'profit':         profit,
        })

    # edge case: no candidates (e.g. current_discount already at max)
    if not candidates:
        return DiscountRecommendation(
            batch_id                 = batch.batch_id,
            recommended_discount_pct = batch.current_discount,
            qty_to_discount          = batch.qty_remaining,
            expected_units_sold      = 0.0,
            expected_revenue         = 0.0,
            expected_profit          = -batch.qty_remaining * batch.cost_price,
            expected_waste_qty       = float(batch.qty_remaining),
            strategy                 = 'none',
            reasoning                = 'No viable discount option found.',
        )

    # build LP
    prob = pulp.LpProblem('discount_optimizer', pulp.LpMaximize)
    x    = [pulp.LpVariable(f'x_{i}', cat='Binary') for i in range(len(candidates))]

    # objective: maximise profit
    prob += pulp.lpSum(c['profit'] * x[i] for i, c in enumerate(candidates))

    # exactly one tier chosen
    prob += pulp.lpSum(x) == 1

    prob.solve(pulp.PULP_CBC_CMD(msg=0))

    # pick best — fall back to index 0 if solver returns no solution
    best_idx = next(
        (i for i, v in enumerate(x) if pulp.value(v) is not None and pulp.value(v) > 0.5),
        0
    )
    best = candidates[best_idx]
    d_pct = best['discount_pct']

    boosted = estimate_demand_at_discount(batch.avg_daily_units, d_pct, elasticity)
    reasoning = (
        f"With {days}d to expiry and {batch.qty_remaining} units remaining, "
        f"current sell rate is {batch.avg_daily_units:.1f}/day. "
        f"A {d_pct}% discount boosts demand to ~{boosted:.1f}/day, "
        f"expected to sell {best['expected_sold']:.0f} units "
        f"with {best['expected_waste']:.0f} units wasted."
    )

    return DiscountRecommendation(
        batch_id                 = batch.batch_id,
        recommended_discount_pct = d_pct,
        qty_to_discount          = batch.qty_remaining,
        expected_units_sold      = round(best['expected_sold'],  1),
        expected_revenue         = round(best['revenue'],        2),
        expected_profit          = round(best['profit'],         2),
        expected_waste_qty       = round(best['expected_waste'], 1),
        strategy                 = _strategy_label(d_pct),
        reasoning                = reasoning,
    )


# ─────────────────────────────────────────────────────────────
# PUBLIC API
# ─────────────────────────────────────────────────────────────

def recommend_discounts(batches: list[BatchDiscountInput]) -> list[DiscountRecommendation]:
    """
    Returns one DiscountRecommendation per BatchDiscountInput.

    Critical batches (expiring ≤ 2 days OR risk ≥ 0.85) use the
    rule-based fast path. Everything else goes through the LP.
    """
    recommendations = []

    for batch in batches:
        use_rules = batch.days_to_expiry <= 2 or batch.risk_score >= 0.85

        if use_rules:
            d_pct, strategy = get_rule_based_discount(batch.days_to_expiry, batch.risk_score)
            elasticity      = _get_elasticity(batch.category)
            days            = max(1, batch.days_to_expiry)
            sell_price      = batch.base_price * (1.0 - d_pct / 100.0)
            boosted         = estimate_demand_at_discount(batch.avg_daily_units, d_pct, elasticity)
            expected_sold   = min(float(batch.qty_remaining), boosted * days)
            expected_waste  = max(0.0, batch.qty_remaining - expected_sold)

            rec = DiscountRecommendation(
                batch_id                 = batch.batch_id,
                recommended_discount_pct = d_pct,
                qty_to_discount          = batch.qty_remaining,
                expected_units_sold      = round(expected_sold, 1),
                expected_revenue         = round(expected_sold * sell_price, 2),
                expected_profit          = round(
                    expected_sold * (sell_price - batch.cost_price)
                    - expected_waste * batch.cost_price, 2
                ),
                expected_waste_qty       = round(expected_waste, 1),
                strategy                 = strategy,
                reasoning                = (
                    f"Rule-based: {batch.days_to_expiry}d to expiry, "
                    f"risk score {batch.risk_score:.2f}."
                ),
            )
        else:
            rec = optimize_discount_lp(batch)

        recommendations.append(rec)

    return recommendations