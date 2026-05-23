"""
LightGBM binary classifier — predicts whether an inventory batch will
expire (partially or fully) before being sold.

Output: risk_score in [0, 1]
  < 0.3   low      — no action needed
  0.3–0.6 medium   — start monitoring
  0.6–0.8 high     — apply discount soon
  > 0.8   critical — apply heavy discount immediately

Tables used (via feature_engineering.py):
  inventory_batches, products, stores, daily_sales
  (no categories table — category is a text column on products)
"""

import os
import joblib
import numpy as np
import pandas as pd
import lightgbm as lgb
from sklearn.model_selection import train_test_split
from sklearn.metrics import roc_auc_score, classification_report
from typing import Optional

from feature_engineering import build_features, build_historical_features

# ── Absolute path so the model file resolves correctly regardless
# of which directory the process is started from
_HERE      = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(_HERE, 'models', 'expiry_risk_model.pkl')

# ─────────────────────────────────────────────────────────────
# FEATURE COLUMNS
# Must exactly match what build_features() and build_historical_features()
# produce after _add_derived_features() runs.
# ─────────────────────────────────────────────────────────────

FEATURE_COLS = [
    # stock / inventory
    'qty_remaining',
    'original_qty',
    'pct_sold',
    # time
    'days_to_expiry',
    'days_since_received',
    'shelf_life_consumed_pct',
    # pricing
    'current_discount',
    'gross_margin_pct',
    # demand
    'avg_daily_units',
    'stddev_daily_units',
    'max_daily_units',
    'days_with_sales',
    'days_to_clear_at_current_rate',
    # product
    'perishability',
    # store
    'city_tier',
    'store_type_grocery',       # one-hot — always present, see STORE_TYPE_COLS
    'store_type_restaurant',    # one-hot — always present
    # calendar
    'current_dow',
    'current_month',
    # derived
    'urgency_score',
    'will_expire_before_clear',
    'surplus_qty',
    'demand_cv',
]


# ─────────────────────────────────────────────────────────────
# TRAIN
# ─────────────────────────────────────────────────────────────

def train_model():
    """
    Trains the LightGBM classifier on historical closed batches.
    Saves the model to MODEL_PATH.
    Returns the trained model or None if there is insufficient data.
    """
    print('Loading historical batch features...')
    df = build_historical_features(days_back=365)

    if df.empty:
        print('No historical data found. Upload inventory and wait for batches to close.')
        return None

    if 'label' not in df.columns:
        print('label column missing from training data.')
        return None

    # Require at least 50 samples with both classes present
    if len(df) < 50:
        print(f'Only {len(df)} closed batches found. Need at least 50 to train.')
        return None

    if df['label'].nunique() < 2:
        print('Training data has only one class. Need both wasted and sold batches.')
        return None

    # Keep only the columns the model will use
    missing = [c for c in FEATURE_COLS if c not in df.columns]
    if missing:
        print(f'Missing feature columns: {missing}')
        return None

    X = df[FEATURE_COLS].fillna(0).astype(float)
    y = df['label'].astype(int)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y,
        test_size=0.2,
        stratify=y,
        random_state=42
    )

    n_neg = (y_train == 0).sum()
    n_pos = (y_train == 1).sum()
    scale = n_neg / n_pos if n_pos > 0 else 1.0

    model = lgb.LGBMClassifier(
        n_estimators=300,
        learning_rate=0.05,
        max_depth=6,
        num_leaves=31,
        min_child_samples=max(5, len(X_train) // 20),
        subsample=0.8,
        colsample_bytree=0.8,
        scale_pos_weight=scale,
        random_state=42,
        verbose=-1
    )

    model.fit(
        X_train, y_train,
        eval_set=[(X_test, y_test)],
        callbacks=[
            lgb.early_stopping(stopping_rounds=30, verbose=False),
            lgb.log_evaluation(period=50)
        ]
    )

    y_proba = model.predict_proba(X_test)[:, 1]
    auc = roc_auc_score(y_test, y_proba)
    print(f'\nTest AUC: {auc:.4f}')
    print(classification_report(y_test, (y_proba >= 0.5).astype(int), zero_division=0))

    fi = pd.Series(model.feature_importances_, index=FEATURE_COLS)
    print('\nTop 10 features by importance:')
    print(fi.nlargest(10).to_string())

    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    print(f'\nModel saved → {MODEL_PATH}')
    return model


# ─────────────────────────────────────────────────────────────
# PREDICT
# ─────────────────────────────────────────────────────────────

def predict_expiry_risk(store_id: Optional[str] = None) -> pd.DataFrame:
    """
    Returns a DataFrame with risk scores for all active/on_sale batches.
    Pass store_id to filter to one store; None returns all stores.

    Raises FileNotFoundError if the model has not been trained yet —
    callers should catch this and fall back to rule-based suggestions.

    Columns returned:
      batch_id, store_id, product_id, qty_remaining, days_to_expiry,
      avg_daily_units, surplus_qty, risk_score, risk_level
    """
    if not os.path.exists(MODEL_PATH):
        raise FileNotFoundError(
            f'Model not found at {MODEL_PATH}. '
            'Run train_model() first or upload more inventory data.'
        )

    model = joblib.load(MODEL_PATH)

    df = build_features(store_id=store_id)

    if df.empty:
        return pd.DataFrame()

    # Ensure all expected feature columns exist (fill any gaps with 0)
    for col in FEATURE_COLS:
        if col not in df.columns:
            df[col] = 0

    X = df[FEATURE_COLS].fillna(0).astype(float)

    df['risk_score'] = model.predict_proba(X)[:, 1]

    df['risk_level'] = pd.cut(
        df['risk_score'],
        bins=[-0.001, 0.3, 0.6, 0.8, 1.001],
        labels=['low', 'medium', 'high', 'critical']
    ).astype(str)

    df = df.sort_values('risk_score', ascending=False)

    keep = [
        'batch_id', 'store_id', 'product_id',
        'qty_remaining', 'days_to_expiry',
        'avg_daily_units', 'surplus_qty',
        'risk_score', 'risk_level',
    ]
    # Only return columns that actually exist (surplus_qty may be missing
    # for edge-case batches with zero avg_daily_units)
    keep = [c for c in keep if c in df.columns]

    return df[keep].reset_index(drop=True)


# ─────────────────────────────────────────────────────────────
# ENTRY POINT  (run directly to train)
# ─────────────────────────────────────────────────────────────

if __name__ == '__main__':
    train_model()