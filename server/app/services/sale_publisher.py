"""
Writes the confirmed discount sale back into MongoDB's items collection
so the customer-facing StoreDetailView can display it.

Fields added/updated on the MongoDB item doc:
  is_on_sale      : true
  discount_pct    : 30          (e.g.)
  sale_price      : 42.00
  sale_qty        : 20          (units available at discounted price)
  expiry_date     : "2025-07-15" (ISO string, for customer display)
  sale_started_at : ISODate
"""

import os
from datetime import datetime, timezone
from bson import ObjectId
from pymongo import MongoClient

from dotenv import load_dotenv
load_dotenv()

MONGO_URI = os.environ.get('MONGO_URI', 'mongodb://localhost:27017/food_waste_db_latest')
MONGO_DB_NAME  = os.environ.get('MONGO_DB_NAME',  'food_waste_db_latest')

_client = None

def _get_db():
    global _client
    if _client is None:
        _client = MongoClient(MONGO_URI)
    return _client[MONGO_DB_NAME]


def publish_sale_to_mongo(
    mongo_item_id: str,
    discount_pct: float,
    sale_qty: int,
    sale_price: float
) -> bool:
    """
    Updates the MongoDB items document with sale info.
    Returns True on success, raises on failure.
    """
    db = _get_db()

    result = db['items'].update_one(
        {'_id': ObjectId(mongo_item_id)},
        {'$set': {
            'is_on_sale':      True,
            'discount_pct':    discount_pct,
            'sale_price':      sale_price,
            'sale_qty':        sale_qty,
            'sale_started_at': datetime.now(timezone.utc),
        }}
    )

    if result.matched_count == 0:
        raise ValueError(
            f"MongoDB item '{mongo_item_id}' not found. "
            "Cannot publish sale to customer app."
        )
    return True


def unpublish_sale_from_mongo(mongo_item_id: str) -> bool:
    """
    Removes sale flags from a MongoDB item (e.g. when sale ends or is cancelled).
    """
    db = _get_db()

    result = db['items'].update_one(
        {'_id': ObjectId(mongo_item_id)},
        {'$set': {
            'is_on_sale':   False,
            'discount_pct': 0,
            'sale_price':   None,
            'sale_qty':     0,
        },
         '$unset': {'sale_started_at': ''}}
    )

    return result.matched_count > 0


def record_sale_in_postgres(
    store_id: str,
    product_id: str,
    units_sold: int,
    price: float,
    discount_pct: float
):
    """
    Upserts today's sale into PostgreSQL daily_sales.
    Call this from your existing order-completion route
    whenever a customer completes a purchase.
    """
    from app.postgresdb.postgres import engine
    from sqlalchemy import text
    from datetime import date

    today = date.today()

    with engine.begin() as conn:
        conn.execute(text("""
            INSERT INTO daily_sales
                (store_id, product_id, sale_date, units_sold, avg_price, avg_discount_pct)
            VALUES
                (:sid, :pid::UUID, :today, :units, :price, :disc)
            ON CONFLICT (store_id, product_id, sale_date) DO UPDATE SET
                units_sold       = daily_sales.units_sold + :units,
                avg_price        = (daily_sales.avg_price + :price) / 2.0,
                avg_discount_pct = (daily_sales.avg_discount_pct + :disc) / 2.0
        """), {
            'sid':   store_id,
            'pid':   product_id,
            'today': today,
            'units': units_sold,
            'price': price,
            'disc':  discount_pct
        })