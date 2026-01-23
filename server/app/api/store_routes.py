from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId
from datetime import datetime

from app.models.Store import Store

store_bp = Blueprint('store', __name__)

@store_bp.route('/create', methods=['POST'])
@jwt_required()
def create_restaurant():
    try:
        if request.method == 'POST':
            user_id = get_jwt_identity()
            data = request.get_json()
            name = data.get('name')
            address = data.get('address')
            contact = data.get('contact')
            description = data.get('description', None)
            location = data.get('location', None)
            category = data.get('category', None)
            open_hours = data.get('open_hours', None)

            if not user_id:
                return jsonify({'message': 'User Id not found'}), 404

            if not name or not address or not contact:
                return jsonify({'message': 'Name, address, and contact are required fields'}), 400
            
            if not isinstance(contact, dict):
                return jsonify({'message': 'Contact information must be provided as a dictionary'}), 400
            

            store_id = Store.create_restaurant(
                name=name,
                address=address,
                owner_id=ObjectId(user_id),
                contact=contact,
                description=description,
                location=location,
                category=category,
                open_hours=open_hours
            )

            return jsonify({'message': 'Store created successfully', 'store_id': store_id}), 201
        else:
            return jsonify({'error': 'Method not allowed'}), 405
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500
    
@store_bp.route('/', methods=['GET'])
def get_all_stores():
    try:
        if request.method == 'GET':
            stores = Store.fetch_all()
            for store in stores:
                store.pop('owner_ids', None)
                store['_id'] = str(store['_id'])
            return jsonify({'stores': stores}), 200
        else:
            return jsonify({'error': 'Method not allowed'}), 405
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500
    
@store_bp.route('/<store_id>', methods=['GET'])
@jwt_required()
def get_store_details(store_id):
    try:
        if request.method == 'GET':
            store = Store.find_by_id(ObjectId(store_id))
            if not store:
                return jsonify({'message': 'Store not found'}), 404
            store['_id'] = str(store['_id'])
            store.pop('owner_ids', None)
            print(store)
            return jsonify({'store': store}), 200
        else:
            return jsonify({'error': 'Method not allowed'}), 405
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500
    
@store_bp.route('/owner/<owner_id>', methods=['POST'])
@jwt_required()
def get_stores_by_owner():
    try:
        if request.method == 'POST':
            owner_id = get_jwt_identity()
            stores = Store.find_by_owner(ObjectId(owner_id))
            return jsonify({'stores': stores}), 200
        else:
            return jsonify({'error': 'Method not allowed'}), 405
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500