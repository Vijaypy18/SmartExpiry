from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId

from app.models.Item import Item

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
                store_id=store_id
            )

            return jsonify({'message': 'Item created successfully', 'item_id': item_id}), 201
        else:
            return jsonify({'error': 'Method not allowed'}), 405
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
            return jsonify({'items': items}), 200
        else:
            return jsonify({'error': 'Method not allowed'}), 405
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500