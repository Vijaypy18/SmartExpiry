"""
Parses the owner's Excel file and inserts rows into PostgreSQL.
The Excel template has these columns (case-insensitive):
  product_name | category | unit | base_price | cost_price |
  batch_code   | quantity | expiry_date | received_date |
  purchase_price | shelf_life_days | perishability | notes

Install: pip install openpyxl pandas
"""

import os
import io
import pandas as pd
from datetime import date, datetime
from sqlalchemy import create_engine, text
from uuid import uuid4

from dotenv import load_dotenv
load_dotenv()

DATABASE_URL = os.environ.get(
    'DATABASE_URL',
    'postgresql://postgres:password@localhost:5432/food_waste_db_for_ml'
)
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

# Required columns (lowercase). Others are optional.
REQUIRED_COLS = {'product_name', 'category', 'base_price', 'cost_price', 'quantity', 'expiry_date'}

VALID_CATEGORIES = {
    'dairy', 'produce', 'packaged', 'cooked', 'beverage', 'bakery', 'meat', 'other'
}

VALID_UNITS = {'piece', 'kg', 'litre', 'gram', 'ml', 'pack', 'portion', 'dozen'}


class UploadError(Exception):
    """Raised when the Excel file has unrecoverable problems."""
    pass


def parse_and_insert(file_bytes: bytes, store_id: str, filename: str) -> dict:
    """
    Reads an Excel or CSV file from bytes, validates every row,
    upserts products, and inserts inventory_batches.

    Returns:
        { inserted: int, skipped: int, errors: [str] }
    """
    # ── 1. Read file ──────────────────────────────────────────
    try:
        if filename.lower().endswith('.csv'):
            df = pd.read_csv(io.BytesIO(file_bytes))
        else:
            df = pd.read_excel(io.BytesIO(file_bytes), engine='openpyxl')
    except Exception as e:
        raise UploadError(f"Cannot read file: {e}")

    if df.empty:
        raise UploadError("File is empty.")

    # normalise column names
    df.columns = [c.strip().lower().replace(' ', '_') for c in df.columns]

    missing = REQUIRED_COLS - set(df.columns)
    if missing:
        raise UploadError(
            f"Missing required columns: {', '.join(sorted(missing))}. "
            f"Please use the provided template."
        )

    # ── 2. Validate store exists in PostgreSQL ────────────────
    with engine.connect() as conn:
        row = conn.execute(
            text("SELECT id, store_type FROM stores WHERE id = :sid"),
            {'sid': store_id}
        ).fetchone()
    if not row:
        raise UploadError(
            f"Store '{store_id}' not found in PostgreSQL. "
            "Ensure the store is registered before uploading inventory."
        )
    store_type = row.store_type

    # ── 3. Process rows ───────────────────────────────────────
    inserted = 0
    skipped  = 0
    errors   = []

    for idx, raw in df.iterrows():
        row_num = idx + 2  # Excel is 1-indexed, header = row 1
        row_errors = _validate_row(raw, row_num)
        if row_errors:
            errors.extend(row_errors)
            skipped += 1
            continue

        try:
            _upsert_product_and_batch(raw, store_id, store_type)
            inserted += 1
        except Exception as e:
            errors.append(f"Row {row_num}: DB error — {e}")
            skipped += 1

    return {'inserted': inserted, 'skipped': skipped, 'errors': errors}


def _validate_row(row: pd.Series, row_num: int) -> list:
    errs = []

    # product_name
    if pd.isna(row.get('product_name')) or str(row['product_name']).strip() == '':
        errs.append(f"Row {row_num}: product_name is required.")

    # category
    cat = str(row.get('category', '')).strip().lower()
    if cat not in VALID_CATEGORIES:
        errs.append(f"Row {row_num}: category '{cat}' invalid. Use: {', '.join(sorted(VALID_CATEGORIES))}")

    # prices
    for col in ('base_price', 'cost_price'):
        val = row.get(col)
        if pd.isna(val) or not _is_positive_number(val):
            errs.append(f"Row {row_num}: {col} must be a positive number.")

    if not errs:  # only check this if prices are valid
        if float(row['cost_price']) > float(row['base_price']):
            errs.append(f"Row {row_num}: cost_price cannot exceed base_price.")

    # quantity
    qty = row.get('quantity')
    if pd.isna(qty) or not _is_positive_int(qty):
        errs.append(f"Row {row_num}: quantity must be a positive integer.")

    # expiry_date
    expiry = _parse_date(row.get('expiry_date'))
    if expiry is None:
        errs.append(f"Row {row_num}: expiry_date must be a valid date (YYYY-MM-DD).")
    elif expiry <= date.today():
        errs.append(f"Row {row_num}: expiry_date {expiry} is already past.")

    # unit (optional but validated if provided)
    unit = str(row.get('unit', 'piece')).strip().lower()
    if unit not in VALID_UNITS:
        errs.append(f"Row {row_num}: unit '{unit}' invalid. Use: {', '.join(sorted(VALID_UNITS))}")

    return errs


def _upsert_product_and_batch(row: pd.Series, store_id: str, store_type: str):
    """
    1. Upsert product (match on store_id + name + category).
    2. Insert a new inventory_batch row.
    Both happen in one transaction.
    """
    name     = str(row['product_name']).strip()
    category = str(row['category']).strip().lower()
    unit     = str(row.get('unit', 'piece')).strip().lower()
    if unit not in VALID_UNITS:
        unit = 'piece'

    base_price  = float(row['base_price'])
    cost_price  = float(row['cost_price'])
    quantity    = int(row['quantity'])
    expiry_date = _parse_date(row['expiry_date'])
    received_date = _parse_date(row.get('received_date')) or date.today()

    shelf_life = _safe_int(row.get('shelf_life_days'))
    if shelf_life is None and store_type == 'grocery':
        # fallback: derive from expiry - received
        shelf_life = (expiry_date - received_date).days

    perishability  = _safe_int(row.get('perishability'), default=3)
    perishability  = max(1, min(5, perishability))

    purchase_price = _safe_float(row.get('purchase_price')) or cost_price
    batch_code     = str(row['batch_code']).strip() if not pd.isna(row.get('batch_code')) else None
    notes          = str(row['notes']).strip()      if not pd.isna(row.get('notes'))      else None

    with engine.begin() as conn:
        # upsert product
        result = conn.execute(text("""
            INSERT INTO products
                (id, store_id, name, category, unit,
                 base_price, cost_price, shelf_life_days, perishability)
            VALUES
                (uuid_generate_v4(), :store_id, :name, :category, :unit,
                 :base_price, :cost_price, :shelf_life, :perishability)
            ON CONFLICT DO NOTHING
            RETURNING id
        """), {
            'store_id': store_id, 'name': name, 'category': category,
            'unit': unit, 'base_price': base_price, 'cost_price': cost_price,
            'shelf_life': shelf_life, 'perishability': perishability
        })
        product_row = result.fetchone()

        if product_row is None:
            # product already exists — fetch its id
            product_row = conn.execute(text("""
                SELECT id FROM products
                WHERE store_id = :store_id AND name = :name AND category = :category
                LIMIT 1
            """), {'store_id': store_id, 'name': name, 'category': category}).fetchone()

        product_id = str(product_row.id)

        # insert batch
        conn.execute(text("""
            INSERT INTO inventory_batches
                (id, store_id, product_id, batch_code, quantity, purchase_price,
                 expiry_date, received_date, notes)
            VALUES
                (uuid_generate_v4(), :store_id, :product_id, :batch_code, :quantity,
                 :purchase_price, :expiry_date, :received_date, :notes)
        """), {
            'store_id': store_id, 'product_id': product_id,
            'batch_code': batch_code, 'quantity': quantity,
            'purchase_price': purchase_price,
            'expiry_date': expiry_date, 'received_date': received_date,
            'notes': notes
        })


# ── helpers ──────────────────────────────────────────────────

def _is_positive_number(v) -> bool:
    try:
        return float(v) > 0
    except (TypeError, ValueError):
        return False


def _is_positive_int(v) -> bool:
    try:
        return int(float(v)) > 0 and float(v) == int(float(v))
    except (TypeError, ValueError):
        return False


def _parse_date(v) -> date | None:
    if v is None or (isinstance(v, float) and pd.isna(v)):
        return None
    if isinstance(v, (datetime, pd.Timestamp)):
        return v.date()
    if isinstance(v, date):
        return v
    for fmt in ('%Y-%m-%d', '%d-%m-%Y', '%d/%m/%Y', '%m/%d/%Y'):
        try:
            return datetime.strptime(str(v).strip(), fmt).date()
        except ValueError:
            continue
    return None


def _safe_int(v, default=None):
    try:
        return int(float(v))
    except (TypeError, ValueError):
        return default


def _safe_float(v, default=None):
    try:
        return float(v)
    except (TypeError, ValueError):
        return default


def generate_template_excel() -> bytes:
    """Returns bytes of a blank Excel template owners can download."""
    cols = [
        'product_name', 'category', 'unit', 'base_price', 'cost_price',
        'quantity', 'expiry_date', 'received_date', 'purchase_price',
        'batch_code', 'shelf_life_days', 'perishability', 'notes'
    ]
    sample = {
        'product_name': 'Full Cream Milk',
        'category':     'dairy',
        'unit':         'litre',
        'base_price':   60,
        'cost_price':   45,
        'quantity':     50,
        'expiry_date':  '2025-07-15',
        'received_date':'2025-07-01',
        'purchase_price': 44,
        'batch_code':   'BATCH-001',
        'shelf_life_days': 14,
        'perishability': 4,
        'notes':        ''
    }
    df = pd.DataFrame([sample], columns=cols)
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine='openpyxl') as w:
        df.to_excel(w, index=False, sheet_name='Inventory')
    return buf.getvalue()