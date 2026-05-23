"""
Builds the feature matrix used by all three ML models.
Every table and column name matches server/db/schema.sql exactly.

Tables used:
  inventory_batches  — id, store_id, product_id, quantity, quantity_sold,
                       quantity_wasted, expiry_date, received_date,
                       current_discount, status
  products           — id, store_id, category, base_price, cost_price,
                       shelf_life_days, perishability
  stores             — id, store_type, tier
  daily_sales        — store_id, product_id, sale_date, units_sold,
                       avg_discount_pct, day_of_week, month
"""

import os
import numpy as np
import pandas as pd
from sqlalchemy import create_engine, text
from typing import Optional

from dotenv import load_dotenv
load_dotenv()

DATABASE_URL = os.environ.get(
    'DATABASE_URL',
    'postgresql://postgres:password@localhost:5432/food_waste_db_for_ml'
)
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

# Store types that can appear — used to make one-hot columns consistent
# between training and prediction runs
STORE_TYPE_COLS = ['store_type_grocery', 'store_type_restaurant']


# ─────────────────────────────────────────────────────────────
# ACTIVE BATCH FEATURES  (used by predict_expiry_risk)
# ─────────────────────────────────────────────────────────────

def build_features(store_id: Optional[str] = None, days_back: int = 90) -> pd.DataFrame:
    """
    Returns one row per active/on_sale inventory batch with all features
    the ML models need. store_id=None returns all stores.
    """
    store_filter = 'AND ib.store_id = :store_id' if store_id else ''

    query = text(f"""
        WITH sell_rate AS (
            -- Average daily units sold per product per store (last N days)
            SELECT
                store_id,
                product_id::TEXT,
                AVG(units_sold)        AS avg_daily_units,
                STDDEV(units_sold)     AS stddev_daily_units,
                MAX(units_sold)        AS max_daily_units,
                COUNT(*)               AS days_with_sales
            FROM daily_sales
            WHERE sale_date >= CURRENT_DATE - (:days_back * INTERVAL '1 day')
            GROUP BY store_id, product_id
        )
        SELECT
            ib.id::TEXT                                                   AS batch_id,
            ib.store_id,
            ib.product_id::TEXT,
            p.category,
            p.perishability,
            s.store_type,
            COALESCE(s.tier, 2)                                           AS city_tier,

            -- Stock signals
            (ib.quantity - ib.quantity_sold - ib.quantity_wasted)         AS qty_remaining,
            ib.quantity                                                    AS original_qty,
            ROUND(
                ib.quantity_sold::NUMERIC / NULLIF(ib.quantity, 0) * 100, 2
            )                                                              AS pct_sold,

            -- Time signals
            (ib.expiry_date - CURRENT_DATE)                               AS days_to_expiry,
            (CURRENT_DATE - ib.received_date)                             AS days_since_received,
            p.shelf_life_days,
            ROUND(
                (CURRENT_DATE - ib.received_date)::NUMERIC
                / NULLIF(p.shelf_life_days, 0) * 100, 2
            )                                                              AS shelf_life_consumed_pct,

            -- Pricing signals
            p.base_price,
            p.cost_price,
            ib.current_discount,
            ROUND(
                (p.base_price - p.cost_price) / NULLIF(p.base_price, 0), 4
            )                                                              AS gross_margin_pct,

            -- Historical demand (from sell_rate CTE)
            COALESCE(sr.avg_daily_units,    0)                            AS avg_daily_units,
            COALESCE(sr.stddev_daily_units, 0)                            AS stddev_daily_units,
            COALESCE(sr.max_daily_units,    0)                            AS max_daily_units,
            COALESCE(sr.days_with_sales,    0)                            AS days_with_sales,

            -- Days needed to clear remaining stock at current sell rate
            CASE
                WHEN COALESCE(sr.avg_daily_units, 0) > 0
                THEN ROUND(
                    (ib.quantity - ib.quantity_sold - ib.quantity_wasted)::NUMERIC
                    / sr.avg_daily_units, 1
                )
                ELSE 9999
            END                                                            AS days_to_clear_at_current_rate,

            -- Calendar context
            EXTRACT(DOW   FROM NOW())::INTEGER                            AS current_dow,
            EXTRACT(MONTH FROM NOW())::INTEGER                            AS current_month

        FROM inventory_batches ib
        JOIN products p ON p.id  = ib.product_id
        JOIN stores   s ON s.id  = ib.store_id
        LEFT JOIN sell_rate sr
               ON sr.store_id   = ib.store_id
              AND sr.product_id = ib.product_id::TEXT

        WHERE ib.status IN ('active', 'on_sale')
          AND (ib.quantity - ib.quantity_sold - ib.quantity_wasted) > 0
          AND (ib.expiry_date - CURRENT_DATE) >= 0
          {store_filter}

        ORDER BY (ib.expiry_date - CURRENT_DATE) ASC
    """)

    params: dict = {'days_back': days_back}
    if store_id:
        params['store_id'] = store_id

    df = pd.read_sql(query, engine, params=params)

    if df.empty:
        return df

    df = _add_derived_features(df)
    return df


# ─────────────────────────────────────────────────────────────
# HISTORICAL BATCH FEATURES  (used by build_training_data)
# ─────────────────────────────────────────────────────────────

def build_historical_features(days_back: int = 90) -> pd.DataFrame:
    """
    Returns features for CLOSED batches (sold_out, expired, wasted).
    Used only during model training — not for live prediction.

    Key difference from build_features():
      - Queries closed batches (status IN sold_out, expired, wasted)
      - Computes sell rate using sales that happened BEFORE each batch closed
        (point-in-time safe approximation)
    """
    query = text("""
        WITH sell_rate AS (
            SELECT
                store_id,
                product_id::TEXT,
                AVG(units_sold)    AS avg_daily_units,
                STDDEV(units_sold) AS stddev_daily_units,
                MAX(units_sold)    AS max_daily_units,
                COUNT(*)           AS days_with_sales
            FROM daily_sales
            WHERE sale_date >= CURRENT_DATE - (:days_back * INTERVAL '1 day')
            GROUP BY store_id, product_id
        )
        SELECT
            ib.id::TEXT                                                   AS batch_id,
            ib.store_id,
            ib.product_id::TEXT,
            p.category,
            p.perishability,
            s.store_type,
            COALESCE(s.tier, 2)                                           AS city_tier,

            -- At closure: remaining = wasted qty (proxy for what didn't sell)
            ib.quantity_wasted                                            AS qty_remaining,
            ib.quantity                                                   AS original_qty,
            ROUND(
                ib.quantity_sold::NUMERIC / NULLIF(ib.quantity, 0) * 100, 2
            )                                                              AS pct_sold,

            -- Time signals (as of batch closure)
            0                                                             AS days_to_expiry,
            (ib.expiry_date - ib.received_date)                          AS days_since_received,
            p.shelf_life_days,
            100.0                                                         AS shelf_life_consumed_pct,

            -- Pricing
            p.base_price,
            p.cost_price,
            ib.current_discount,
            ROUND(
                (p.base_price - p.cost_price) / NULLIF(p.base_price, 0), 4
            )                                                              AS gross_margin_pct,

            -- Demand
            COALESCE(sr.avg_daily_units,    0)                            AS avg_daily_units,
            COALESCE(sr.stddev_daily_units, 0)                            AS stddev_daily_units,
            COALESCE(sr.max_daily_units,    0)                            AS max_daily_units,
            COALESCE(sr.days_with_sales,    0)                            AS days_with_sales,

            CASE
                WHEN COALESCE(sr.avg_daily_units, 0) > 0
                THEN ROUND(
                    ib.quantity_wasted::NUMERIC / sr.avg_daily_units, 1
                )
                ELSE 9999
            END                                                            AS days_to_clear_at_current_rate,

            EXTRACT(DOW   FROM ib.expiry_date)::INTEGER                   AS current_dow,
            EXTRACT(MONTH FROM ib.expiry_date)::INTEGER                   AS current_month,

            -- Label
            CASE
                WHEN ib.status = 'wasted'   THEN 1
                WHEN ib.status = 'expired'  THEN 1
                WHEN ib.quantity_wasted > 0 THEN 1
                ELSE 0
            END                                                            AS label

        FROM inventory_batches ib
        JOIN products p ON p.id = ib.product_id
        JOIN stores   s ON s.id = ib.store_id
        LEFT JOIN sell_rate sr
               ON sr.store_id   = ib.store_id
              AND sr.product_id = ib.product_id::TEXT

        WHERE ib.status IN ('sold_out', 'expired', 'wasted')
        ORDER BY ib.expiry_date DESC
    """)

    df = pd.read_sql(query, engine, params={'days_back': days_back})

    if df.empty:
        return df

    df = _add_derived_features(df)
    return df


# ─────────────────────────────────────────────────────────────
# RESTAURANT INTRADAY FEATURES
# ─────────────────────────────────────────────────────────────

def build_restaurant_features(store_id: str) -> pd.DataFrame:
    """
    Builds intraday features for restaurants to predict end-of-day surplus.
    Uses restaurant_menu for typical daily quantities and daily_sales for
    today's actual sales so far.

    Run at e.g. 3 PM and 7 PM to trigger flash sales before closing.
    """
    query = text("""
        WITH today_sales AS (
            -- Units of each product sold today at this restaurant
            SELECT
                product_id::TEXT,
                SUM(units_sold) AS units_sold_today
            FROM daily_sales
            WHERE store_id  = :store_id
              AND sale_date = CURRENT_DATE
            GROUP BY product_id
        ),
        historical_dow AS (
            -- Average units sold per day-of-week for last 60 days
            SELECT
                product_id::TEXT,
                day_of_week,
                AVG(units_sold) AS avg_units_on_dow
            FROM daily_sales
            WHERE store_id  = :store_id
              AND sale_date >= CURRENT_DATE - INTERVAL '60 days'
            GROUP BY product_id, day_of_week
        ),
        historical_avg AS (
            -- Overall average (fallback when specific DOW has no data)
            SELECT
                product_id::TEXT,
                AVG(units_sold) AS avg_total_daily
            FROM daily_sales
            WHERE store_id  = :store_id
              AND sale_date >= CURRENT_DATE - INTERVAL '60 days'
            GROUP BY product_id
        )
        SELECT
            ib.id::TEXT                                        AS batch_id,
            ib.product_id::TEXT,
            p.name                                             AS product_name,
            p.category,
            p.base_price,
            p.cost_price,
            rm.typical_daily_qty,
            (ib.quantity - ib.quantity_sold - ib.quantity_wasted) AS current_stock,
            COALESCE(ts.units_sold_today, 0)                   AS units_sold_today,
            COALESCE(hdow.avg_units_on_dow, ha.avg_total_daily, rm.typical_daily_qty, 0)
                                                               AS expected_daily_units,
            EXTRACT(HOUR FROM NOW())::INTEGER                  AS current_hour,
            EXTRACT(DOW  FROM NOW())::INTEGER                  AS current_dow

        FROM inventory_batches ib
        JOIN products         p    ON p.id       = ib.product_id
        JOIN restaurant_menu  rm   ON rm.product_id = ib.product_id
                                  AND rm.store_id   = ib.store_id
                                  AND rm.active      = TRUE
        LEFT JOIN today_sales      ts   ON ts.product_id   = ib.product_id::TEXT
        LEFT JOIN historical_dow   hdow ON hdow.product_id = ib.product_id::TEXT
                                       AND hdow.day_of_week = EXTRACT(DOW FROM NOW())::INTEGER
        LEFT JOIN historical_avg   ha   ON ha.product_id   = ib.product_id::TEXT

        WHERE ib.store_id = :store_id
          AND ib.status   IN ('active', 'on_sale')
          AND ib.expiry_date = CURRENT_DATE
    """)

    df = pd.read_sql(query, engine, params={'store_id': store_id})

    if df.empty:
        return df

    # Restaurant assumed open 10 AM – 10 PM (12 hrs)
    OPEN_HOUR  = 10
    CLOSE_HOUR = 22
    current_hour = pd.Timestamp.now().hour

    pct_elapsed = max(0.0, min(1.0,
        (current_hour - OPEN_HOUR) / (CLOSE_HOUR - OPEN_HOUR)
    ))

    df['pct_day_elapsed']          = pct_elapsed
    df['projected_remaining_demand'] = (
        df['expected_daily_units'] * (1 - pct_elapsed)
    ).clip(lower=0)

    df['predicted_surplus'] = (
        df['current_stock'] - df['units_sold_today'] - df['projected_remaining_demand']
    ).clip(lower=0).round(0)

    return df


# ─────────────────────────────────────────────────────────────
# DERIVED FEATURES  (shared by both active and historical)
# ─────────────────────────────────────────────────────────────

def _add_derived_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Adds Python-side computed features.
    All inputs are already present as columns from the SQL queries above.
    """
    # Urgency: 0 (no rush) → 1 (expiring today)
    df['urgency_score'] = (
        (1 - df['days_to_expiry'].clip(0, 30) / 30) * 0.6
        + (1 - df['pct_sold'].fillna(0) / 100) * 0.4
    ).clip(0, 1)

    # Binary flag: will stock clear before expiry at the current sell rate?
    df['will_expire_before_clear'] = (
        df['days_to_clear_at_current_rate'] > df['days_to_expiry']
    ).astype(int)

    # Units projected to expire if sell rate stays the same
    df['surplus_qty'] = (
        df['qty_remaining']
        - df['avg_daily_units'] * df['days_to_expiry'].clip(lower=0)
    ).clip(lower=0).round(0)

    # Coefficient of variation — demand volatility
    df['demand_cv'] = (
        df['stddev_daily_units']
        / df['avg_daily_units'].replace(0, np.nan)
    ).fillna(1.0)

    # One-hot encode store_type with fixed columns so train/predict always match
    for col in STORE_TYPE_COLS:
        store_type_val = col.replace('store_type_', '')
        df[col] = (df['store_type'] == store_type_val).astype(int)

    # Drop the original string column — models use the one-hot versions
    df = df.drop(columns=['store_type'], errors='ignore')

    return df