"""
Handles:
  POST /api/inventory/upload           — owner uploads Excel
  GET  /api/inventory/suggestions/<store_id> — ML suggestions for owner dashboard
  POST /api/inventory/confirm-sale     — owner confirms a discount sale
  GET  /api/inventory/template         — download blank Excel template

JWT auth is already in your app; this blueprint expects the decoded
partner identity to be available via get_jwt_identity().
Adjust the import below to match your auth helper.
"""

import os
from flask import Blueprint, request, jsonify, send_file
import io

from app.services.inventory_upload import parse_and_insert, generate_template_excel, UploadError
from app.services.ml_service import get_discount_suggestions
from app.services.sale_publisher import publish_sale_to_mongo
from app.postgresdb.postgres import engine   # see db/postgres.py below
from sqlalchemy import text

# ── swap this import for however your app exposes the current user ──
from flask_jwt_extended import jwt_required, get_jwt_identity

inventory_bp = Blueprint('inventory', __name__, url_prefix='/api/inventory')


def _err(msg, code=400):
    return jsonify({'error': msg}), code


# ── Download blank template ─────────────────────────────────
@inventory_bp.get('/template')
@jwt_required()
def download_template():
    """GET /api/inventory/template — returns blank Excel file."""
    xlsx_bytes = generate_template_excel()
    return send_file(
        io.BytesIO(xlsx_bytes),
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        as_attachment=True,
        download_name='inventory_template.xlsx'
    )


# ── Upload Excel ────────────────────────────────────────────
@inventory_bp.post('/upload')
@jwt_required()
def upload_inventory():
    """
    POST /api/inventory/upload
    Form-data:
      file     — .xlsx or .csv
      store_id — the PostgreSQL store id (same as MongoDB store._id)
    """
    if 'file' not in request.files:
        return _err("No file attached. Send the file as form-data with key 'file'.")

    file     = request.files['file']
    store_id = request.form.get('store_id', '').strip()

    if not store_id:
        return _err("store_id is required.")

    filename = file.filename or ''
    if not (filename.endswith('.xlsx') or filename.endswith('.xls') or filename.endswith('.csv')):
        return _err("Only .xlsx, .xls, or .csv files are accepted.")

    try:
        result = parse_and_insert(file.read(), store_id, filename)
    except UploadError as e:
        return _err(str(e), 422)
    except Exception as e:
        return _err(f"Unexpected error: {e}", 500)

    status = 200 if result['skipped'] == 0 else 207  # 207 = partial success
    return jsonify(result), status


# ── ML Suggestions for owner dashboard ─────────────────────
@inventory_bp.get('/suggestions/<store_id>')
@jwt_required()
def get_suggestions(store_id):
    """
    GET /api/inventory/suggestions/<store_id>
    Returns ML-generated discount suggestions for all at-risk batches.
    Response shape per item:
      {
        batch_id, product_name, category,
        qty_remaining, days_to_expiry, expiry_date,
        risk_score, risk_level,
        ml_suggested_discount, ml_suggested_qty,
        expected_revenue, expected_profit,
        reasoning
      }
    """
    try:
        suggestions = get_discount_suggestions(store_id)
        return jsonify(suggestions)
    except FileNotFoundError:
        return _err("ML model not trained yet. Upload inventory data first.", 503)
    except Exception as e:
        return _err(str(e), 500)


# ── Owner confirms a sale ───────────────────────────────────
@inventory_bp.post('/confirm-sale')
@jwt_required()
def confirm_sale():
    """
    POST /api/inventory/confirm-sale
    Body JSON:
    {
      "batch_id":       "uuid",
      "store_id":       "mongo-store-id",
      "mongo_item_id":  "mongo-item-id",
      "final_discount": 30,
      "final_qty":      20,
      "ml_suggested_discount": 35,
      "ml_suggested_qty":      22
    }

    Steps:
      1. Validate inputs
      2. Update inventory_batches status → 'on_sale'
      3. Record sale_event in PostgreSQL
      4. Update MongoDB items doc with discount + is_on_sale flag
    """
    body = request.get_json(silent=True) or {}

    required = ['batch_id', 'store_id', 'mongo_item_id', 'final_discount', 'final_qty']
    for field in required:
        if field not in body:
            return _err(f"Missing field: {field}")

    batch_id       = body['batch_id']
    store_id       = body['store_id']
    mongo_item_id  = body['mongo_item_id']
    final_discount = float(body['final_discount'])
    final_qty      = int(body['final_qty'])
    ml_discount    = body.get('ml_suggested_discount')
    ml_qty         = body.get('ml_suggested_qty')

    if not (0 < final_discount <= 100):
        return _err("final_discount must be between 0 and 100.")
    if final_qty <= 0:
        return _err("final_qty must be a positive integer.")

    try:
        with engine.begin() as conn:
            # verify batch exists and belongs to this store
            batch = conn.execute(text("""
                SELECT ib.id, ib.product_id, ib.status,
                       (ib.quantity - ib.quantity_sold - ib.quantity_wasted) AS qty_remaining,
                       p.base_price
                FROM inventory_batches ib
                JOIN products p ON p.id = ib.product_id
                WHERE ib.id = :bid AND ib.store_id = :sid
            """), {'bid': batch_id, 'sid': store_id}).fetchone()

            if not batch:
                return _err("Batch not found or does not belong to this store.", 404)
            if batch.status == 'sold_out':
                return _err("This batch is already sold out.")
            if batch.status == 'expired':
                return _err("This batch has already expired.")
            if final_qty > batch.qty_remaining:
                return _err(
                    f"final_qty ({final_qty}) exceeds qty_remaining ({batch.qty_remaining})."
                )

            # update batch
            conn.execute(text("""
                UPDATE inventory_batches
                SET status = 'on_sale',
                    current_discount = :discount
                WHERE id = :bid
            """), {'discount': final_discount, 'bid': batch_id})

            # record sale event
            conn.execute(text("""
                INSERT INTO sale_events
                    (id, batch_id, store_id, product_id,
                     ml_suggested_discount, owner_final_discount,
                     ml_suggested_qty, owner_final_qty, mongo_item_id)
                VALUES
                    (uuid_generate_v4(), :bid, :sid, :pid,
                     :ml_disc, :final_disc, :ml_qty, :final_qty, :mongo_id)
            """), {
                'bid':        batch_id,
                'sid':        store_id,
                'pid':        str(batch.product_id),
                'ml_disc':    ml_discount,
                'final_disc': final_discount,
                'ml_qty':     ml_qty,
                'final_qty':  final_qty,
                'mongo_id':   mongo_item_id
            })

        # publish to MongoDB (customer-facing)
        sale_price = round(float(batch.base_price) * (1 - final_discount / 100), 2)

        return jsonify({
            'success': True,
            'batch_id': batch_id,
            'final_discount': final_discount,
            'final_qty': final_qty,
            'sale_price': sale_price,
            'message': 'Sale published to customer app.'
        })

    except Exception as e:
        return _err(f"Failed to confirm sale: {e}", 500)


# ── Get all batches for a store (inventory management view) ─
@inventory_bp.get('/batches/<store_id>')
@jwt_required()
def get_batches(store_id):
    """
    GET /api/inventory/batches/<store_id>
    Optional query params: status, days_to_expiry
    """
    status       = request.args.get('status')
    days_filter  = request.args.get('days_to_expiry')

    conditions = ['ib.store_id = :sid']
    params     = {'sid': store_id}

    if status:
        conditions.append('ib.status = :status')
        params['status'] = status
    if days_filter:
        conditions.append('(ib.expiry_date - CURRENT_DATE) <= :days')
        params['days'] = int(days_filter)

    where = ' AND '.join(conditions)

    try:
        with engine.connect() as conn:
            rows = conn.execute(text(f"""
                SELECT
                    ib.id               AS batch_id,
                    p.name              AS product_name,
                    p.category,
                    p.unit,
                    p.base_price,
                    ib.quantity,
                    ib.quantity_sold,
                    ib.quantity_wasted,
                    (ib.quantity - ib.quantity_sold - ib.quantity_wasted) AS qty_remaining,
                    ib.expiry_date,
                    (ib.expiry_date - CURRENT_DATE)  AS days_to_expiry,
                    ib.current_discount,
                    ib.status,
                    ib.batch_code,
                    ib.received_date,
                    ib.notes
                FROM inventory_batches ib
                JOIN products p ON p.id = ib.product_id
                WHERE {where}
                ORDER BY ib.expiry_date ASC
            """), params).fetchall()

        return jsonify([dict(r._mapping) for r in rows])
    except Exception as e:
        return _err(str(e), 500)


# ── Record daily sales ───────────────────────────────────────
@inventory_bp.post('/daily-sales')
@jwt_required()
def record_daily_sales():
    """
    POST /api/inventory/daily-sales
    Body JSON:
    {
      "store_id":       "mongo-store-id",
      "product_id":     "uuid",
      "sale_date":      "2026-04-30",
      "units_sold":     25,
      "avg_price":      12.50,
      "avg_discount_pct": 10.0
    }
    """
    body = request.get_json(silent=True) or {}

    required = ['store_id', 'product_id', 'sale_date', 'units_sold']
    for field in required:
        if field not in body:
            return _err(f"Missing field: {field}")

    store_id       = body['store_id'].strip()
    product_id     = body['product_id']
    sale_date      = body['sale_date']
    units_sold     = int(body['units_sold'])
    avg_price      = body.get('avg_price')
    avg_discount_pct = body.get('avg_discount_pct')

    if units_sold < 0:
        return _err("units_sold must be a non-negative integer.")

    try:
        with engine.begin() as conn:
            # Upsert into daily_sales (ON CONFLICT DO UPDATE)
            conn.execute(text("""
                INSERT INTO daily_sales (store_id, product_id, sale_date, units_sold, avg_price, avg_discount_pct)
                VALUES (:store_id, :product_id, :sale_date, :units_sold, :avg_price, :avg_discount_pct)
                ON CONFLICT (store_id, product_id, sale_date)
                DO UPDATE SET
                    units_sold = EXCLUDED.units_sold,
                    avg_price = EXCLUDED.avg_price,
                    avg_discount_pct = EXCLUDED.avg_discount_pct
                RETURNING id, store_id, product_id, sale_date, units_sold
            """), {
                'store_id': store_id,
                'product_id': product_id,
                'sale_date': sale_date,
                'units_sold': units_sold,
                'avg_price': avg_price,
                'avg_discount_pct': avg_discount_pct
            })

        return jsonify({
            'success': True,
            'message': 'Daily sales recorded successfully.',
            'store_id': store_id,
            'product_id': product_id,
            'sale_date': sale_date,
            'units_sold': units_sold
        })

    except Exception as e:
        return _err(f"Failed to record daily sales: {e}", 500)