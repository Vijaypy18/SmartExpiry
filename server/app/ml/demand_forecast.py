"""
Forecasts daily demand for a product at a store.
Uses Prophet when >= 30 days of history exist,
falls back to a weighted rolling average otherwise.

Compatible with:
  - PostgreSQL schema v2 (TEXT store_id, UUID product_id)
  - Table: daily_sales  (not daily_product_sales)
  - Column: avg_discount_pct  (not avg_discount)
  - Engine imported from app.db.postgres (not created here)
"""

import os
import sys
import warnings
import numpy as np
import pandas as pd
from sqlalchemy import text

from dotenv import load_dotenv
load_dotenv()

warnings.filterwarnings("ignore")

# ── engine: use the shared Flask app engine when running inside Flask,
#    fall back to creating one when run standalone (e.g. for testing)
try:
    from app.postgresdb.postgres import engine
except ImportError:
    from sqlalchemy import create_engine
    engine = create_engine(
        os.environ.get('DATABASE_URL',
                       'postgresql://postgres:password@localhost:5432/food_waste_db_for_ml'),
        pool_pre_ping=True
    )

MIN_DAYS_FOR_PROPHET = 30


# ─────────────────────────────────────────────────────────────
# DATA LOADERS
# ─────────────────────────────────────────────────────────────

def _load_sales_history(store_id: str, product_id: str, days_back: int = 180) -> pd.DataFrame:
    """
    Loads daily sales history from the `daily_sales` table.

    store_id   is TEXT  — no cast needed
    product_id is UUID  — cast to ::UUID
    """
    with engine.connect() as conn:
        df = pd.read_sql(text("""
            SELECT
                sale_date        AS ds,
                units_sold       AS y,
                avg_discount_pct AS discount
            FROM daily_sales
            WHERE store_id  = :store_id
              AND product_id = :product_id::UUID
              AND sale_date >= CURRENT_DATE - :days_back * INTERVAL '1 day'
            ORDER BY sale_date ASC
        """), conn, params={
            'store_id':   store_id,
            'product_id': product_id,
            'days_back':  days_back,
        })

    df['ds'] = pd.to_datetime(df['ds'])
    return df


def _load_calendar_events(region: str = 'all') -> pd.DataFrame:
    """Loads Indian festival / holiday events for Prophet holidays."""
    with engine.connect() as conn:
        df = pd.read_sql(text("""
            SELECT event_date, event_name, demand_impact
            FROM calendar_events
            WHERE region IN ('all', :region)
            ORDER BY event_date
        """), conn, params={'region': region})

    df['event_date'] = pd.to_datetime(df['event_date'])
    return df


# ─────────────────────────────────────────────────────────────
# PROPHET FORECAST
# ─────────────────────────────────────────────────────────────

def _forecast_with_prophet(
    history: pd.DataFrame,
    calendar: pd.DataFrame,
    horizon_days: int
) -> pd.DataFrame:
    try:
        from prophet import Prophet
    except ImportError:
        raise ImportError("Install prophet: pip install prophet")

    # build Prophet-compatible holidays dataframe
    holidays = (
        calendar[['event_date', 'event_name']]
        .rename(columns={'event_date': 'ds', 'event_name': 'holiday'})
        .copy()
    )
    holidays['lower_window'] = -1
    holidays['upper_window'] = 1

    model = Prophet(
        yearly_seasonality=True,
        weekly_seasonality=True,
        daily_seasonality=False,
        holidays=holidays,
        seasonality_mode='multiplicative',
        interval_width=0.8,
        changepoint_prior_scale=0.1,
    )

    history_fit = history[['ds', 'y']].copy()

    # discount regressor: only add if we actually have non-null values
    has_discount = (
        'discount' in history.columns
        and history['discount'].notna().any()
    )
    if has_discount:
        model.add_regressor('discount')
        history_fit['discount'] = history['discount'].fillna(0)

    model.fit(history_fit)

    future = model.make_future_dataframe(periods=horizon_days, freq='D')
    if has_discount:
        future['discount'] = 0

    forecast = model.predict(future)
    result = forecast.tail(horizon_days)[['ds', 'yhat', 'yhat_lower', 'yhat_upper']].copy()
    result['yhat']       = result['yhat'].clip(lower=0)
    result['yhat_lower'] = result['yhat_lower'].clip(lower=0)
    result['yhat_upper'] = result['yhat_upper'].clip(lower=0)

    return result.rename(columns={
        'yhat':       'forecast_units',
        'yhat_lower': 'forecast_lower',
        'yhat_upper': 'forecast_upper',
    })


# ─────────────────────────────────────────────────────────────
# FALLBACK: WEIGHTED ROLLING AVERAGE
# ─────────────────────────────────────────────────────────────

def _forecast_with_rolling(history: pd.DataFrame, horizon_days: int) -> pd.DataFrame:
    """
    Used when < 30 days of sales history exist.
    Applies exponential decay weighting and day-of-week adjustment.
    """
    today = pd.Timestamp.today().normalize()

    if history.empty:
        # no history at all — conservative default of 2 units/day
        rows = []
        for i in range(horizon_days):
            rows.append({
                'ds':             today + pd.Timedelta(days=i + 1),
                'forecast_units': 2.0,
                'forecast_lower': 0.0,
                'forecast_upper': 5.0,
            })
        return pd.DataFrame(rows)

    # day-of-week factors
    history = history.copy()
    history['dow'] = history['ds'].dt.dayofweek
    overall_avg = history['y'].mean() or 1.0
    dow_avg     = history.groupby('dow')['y'].mean()
    dow_factors = (dow_avg / overall_avg).to_dict()

    # exponentially weighted base rate from last 30 days
    recent  = history.tail(30).copy()
    n       = len(recent)
    weights = np.exp(np.linspace(0, 1, n))
    base_rate = float(np.average(recent['y'], weights=weights))
    std       = float(history['y'].std()) if len(history) > 1 else base_rate * 0.3

    rows = []
    for i in range(horizon_days):
        future_date = today + pd.Timedelta(days=i + 1)
        factor = dow_factors.get(future_date.dayofweek, 1.0)
        units  = max(0.0, base_rate * factor)
        rows.append({
            'ds':             future_date,
            'forecast_units': round(units, 2),
            'forecast_lower': round(max(0.0, units - std), 2),
            'forecast_upper': round(units + std, 2),
        })

    return pd.DataFrame(rows)


# ─────────────────────────────────────────────────────────────
# PUBLIC API
# ─────────────────────────────────────────────────────────────

def forecast_demand(
    store_id: str,
    product_id: str,
    horizon_days: int = 14,
    region: str = 'all',
) -> dict:
    """
    Returns demand forecast for one product at one store.

    Return shape:
    {
        store_id, product_id,
        method: 'prophet' | 'rolling_average',
        horizon_days: int,
        forecast: [{ date, units, lower, upper }, ...],
        total_forecast_units: float,
        avg_daily_forecast: float,
    }
    """
    horizon_days = max(1, horizon_days)
    history = _load_sales_history(store_id, product_id)

    if len(history) >= MIN_DAYS_FOR_PROPHET:
        calendar    = _load_calendar_events(region)
        forecast_df = _forecast_with_prophet(history, calendar, horizon_days)
        method      = 'prophet'
    else:
        forecast_df = _forecast_with_rolling(history, horizon_days)
        method      = 'rolling_average'

    forecast_list = [
        {
            'date':  str(row.ds.date()),
            'units': round(float(row.forecast_units), 2),
            'lower': round(float(row.forecast_lower), 2),
            'upper': round(float(row.forecast_upper), 2),
        }
        for _, row in forecast_df.iterrows()
    ]

    total = sum(f['units'] for f in forecast_list)

    return {
        'store_id':             store_id,
        'product_id':           product_id,
        'method':               method,
        'horizon_days':         horizon_days,
        'forecast':             forecast_list,
        'total_forecast_units': round(total, 2),
        'avg_daily_forecast':   round(total / horizon_days, 2),
    }


def forecast_all_at_risk(store_id: str) -> list[dict]:
    """
    Runs demand forecasts for every active/on_sale batch in a store.
    Used by the scheduler job.
    """
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT DISTINCT product_id::TEXT
            FROM inventory_batches
            WHERE store_id = :sid
              AND status IN ('active', 'on_sale')
              AND (quantity - quantity_sold - quantity_wasted) > 0
              AND expiry_date > CURRENT_DATE
        """), {'sid': store_id}).fetchall()

    results = []
    for row in rows:
        pid = row[0]
        try:
            results.append(forecast_demand(store_id, pid))
        except Exception as exc:
            print(f"[demand_forecast] Failed for product {pid}: {exc}")

    return results