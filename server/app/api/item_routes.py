from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId

from app.models.Item import Item
from app.models.Store import Store
from app.models.Partner import Partner

item_bp = Blueprint('item', __name__)

@item_bp.route('/create/<store_id>', methods=['POST'])
@jwt_required()
def create_item(store_id):
    try:
        if request.method == 'POST':
            user_id = get_jwt_identity()
            data = request.get_json()
            name = data.get('name')
            selling_price = data.get('selling_price')
            base_price = data.get('base_price')
            quantity = data.get('quantity') or 1
            unit = data.get('unit') or 'piece'
            stock_quantity = data.get('stock_quantity') or 1
            expiry_date = data.get('expiry_date')
            description = data.get('description', None)
            media = data.get('media', [])
            store_id = store_id

            if not user_id:
                return jsonify({'message': 'User Id not found'}), 404

            if not name or not selling_price or not base_price or not expiry_date or not store_id:
                return jsonify({'message': 'Name, price, MRP, expiry date, and store ID are required fields'}), 400

            item_id = Item.create_item(
                name=name,
                description=description,
                selling_price=selling_price,
                base_price=base_price,
                quantity=quantity,
                unit=unit,
                stock_quantity=stock_quantity,
                expiry_date=expiry_date,
                store_id=store_id,
                media=media
            )

            return jsonify({'message': 'Item created successfully', 'item_id': item_id}), 201
        else:
            return jsonify({'error': 'Method not allowed'}), 405
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500
    
@item_bp.route('/<item_id>', methods=['GET'])
@jwt_required()
def get_item_details(item_id):
    try:
        if request.method == 'GET':
            item = Item.find_by_id(ObjectId(item_id))
            if not item:
                return jsonify({'message': 'Item not found'}), 404
            item.pop('store_id', None)
            item['_id'] = str(item['_id'])
            return jsonify({'item': item}), 200
        else:
            return jsonify({'error': 'Method not allowed'}), 405
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500
    
@item_bp.route('/store/<store_id>', methods=['GET'])
def get_items_by_store(store_id):
    try:
        if request.method == 'GET':
            items = Item.find_by_store(ObjectId(store_id))
            for item in items:
                item['_id'] = str(item['_id'])
                item.pop('store_id', None)
                item['media'] = [u for u in item.get('media', []) if isinstance(u, str)]
                if item.get('expiry_date') and hasattr(item['expiry_date'], 'isoformat'):
                    item['expiry_date'] = item['expiry_date'].isoformat()
            return jsonify({'items': items}), 200
        else:
            return jsonify({'error': 'Method not allowed'}), 405
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500


def _item_owned_by_partner(item_id, user_id):
    """Check if item belongs to a store owned by current partner."""
    item = Item.find_by_id(ObjectId(item_id))
    if not item:
        return None, None
    partner = Partner.find_by_user_id(ObjectId(user_id))
    if not partner:
        return None, item
    store = Store.find_by_id(item.get('store_id'))
    if not store:
        return None, item
    if partner['_id'] not in store.get('owner_ids', []):
        return None, item
    return item, partner


@item_bp.route('/<item_id>/media/upload', methods=['POST'])
@jwt_required()
def upload_item_media(item_id):
    """
    Upload one or more product images to Cloudinary and store URLs in item.media array.
    Form-data: files[] or file
    """
    try:
        from app.services.cloudinary_service import upload_file
        user_id = get_jwt_identity()
        item, _ = _item_owned_by_partner(item_id, user_id)
        if not item:
            return jsonify({'message': 'Item not found or access denied'}), 404

        files = request.files.getlist('files') or request.files.getlist('file')
        if not files or (len(files) == 1 and not files[0].filename):
            return jsonify({'message': 'No file(s) provided'}), 400

        links = []
        for f in files:
            if f.filename:
                result = upload_file(f, folder='item_media')
                links.append(result['url'])

        updated = Item.add_media(item_id, links)
        if not updated:
            return jsonify({'message': 'Failed to save item media'}), 500

        updated['_id'] = str(updated['_id'])
        updated.pop('store_id', None)
        updated['media'] = [u for u in updated.get('media', []) if isinstance(u, str)]
        if updated.get('expiry_date') and hasattr(updated['expiry_date'], 'isoformat'):
            updated['expiry_date'] = updated['expiry_date'].isoformat()
        return jsonify({'success': True, 'item': updated}), 201
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500
