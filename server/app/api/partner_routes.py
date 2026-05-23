from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId
from datetime import datetime

from app.models.Partner import Partner

partner_bp = Blueprint('partner', __name__)

@partner_bp.route('/me', methods=['GET'])
@jwt_required()
def get_current_partner():
    """Get the current authenticated partner's profile"""
    try:
        user_id = get_jwt_identity()
        partner = Partner.find_by_user_id(ObjectId(user_id))
        if not partner:
            return jsonify({'success': False, 'message': 'Partner profile not found'}), 404
        
        partner['_id'] = str(partner['_id'])
        partner['user_id'] = str(partner['user_id'])
        for doc in partner.get('documents', []):
            doc['_id'] = str(doc['_id'])
            if doc.get('verifier_id'):
                doc['verifier_id'] = str(doc['verifier_id'])
        partner['verified_by'] = str(partner.get('verified_by')) if partner.get('verified_by') else None
        return jsonify({
            'success': True,
            'data': partner
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'error': f"Internal Server Error : {str(e)}"}), 500

@partner_bp.route('/profile', methods=['GET'])
@jwt_required()
def get_partner_profile():
    try:
        user_id = get_jwt_identity()
        partner = Partner.find_by_user_id(ObjectId(user_id))
        if not partner:
            return jsonify({'message': 'Partner profile not found'}), 404
        partner['_id'] = str(partner['_id'])
        partner['user_id'] = str(partner['user_id'])
        partner['verified_by'] = str(partner.get('verified_by')) if partner.get('verified_by') else None
        for doc in partner.get('documents', []):
            doc['_id'] = str(doc['_id'])
            if doc.get('verifier_id'):
                doc['verifier_id'] = str(doc['verifier_id'])
        return jsonify({'partner': partner}), 200
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500
    
@partner_bp.route('/register', methods=['POST'])
@jwt_required()
def create_partner_profile():
    try:
        user_id = get_jwt_identity()
        data = request.get_json()
        business_name = data.get('business_name')
        business_email = data.get('business_email')
        business_phone = data.get('business_phone', None)
        address = data.get('address', "")
        bank_info = data.get('bank_info', None)
        documents = data.get('documents', None)
        
        if not user_id or not business_name or not business_email:
            return jsonify({'error': 'Missing required fields'}), 400

        result = Partner.create_partner(
            user_id=user_id,
            business_name=business_name,
            business_email=business_email,
            business_phone=business_phone,
            address=address,
            bank_info=bank_info,
            documents=documents
        )

        if isinstance(result, tuple):
            return result  # Return error response if any

        return jsonify({'message': 'Partner profile created successfully', 'partner_id': result}), 201
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500
    
@partner_bp.route('/update/<partner_id>', methods=['PUT'])
@jwt_required()
def update_partner_profile(partner_id):
    try:
        data = request.get_json()
        update_data = {}

        allowed_fields = ['business_name', 'business_email', 'business_phone', 'address', 'bank_info', 'documents', 'status']
        for field in allowed_fields:
            if field in data:
                update_data[field] = data[field]

        if not update_data:
            return jsonify({'message': 'No data to update'}), 400

        update_data['updated_at'] = datetime.utcnow()

        updated_partner = Partner.find_one_and_update(
            {'_id': ObjectId(partner_id)},
            update_data,
            return_document=True
        )

        if not updated_partner:
            return jsonify({'message': 'Partner profile not found'}), 404

        updated_partner['_id'] = str(updated_partner['_id'])
        updated_partner['user_id'] = str(updated_partner['user_id'])
        for doc in updated_partner.get('documents', []):
            doc['_id'] = str(doc['_id'])
            if doc.get('verifier_id'):
                doc['verifier_id'] = str(doc['verifier_id'])

        return jsonify({'message': 'Partner profile updated', 'partner': updated_partner}), 200
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500
    
@partner_bp.route('/store', methods=['POST'])
@jwt_required()
def create_partner_store():
    try:
        user_id = get_jwt_identity()
        data = request.get_json()
        partner = Partner.find_by_user_id(ObjectId(user_id))
        if not partner:
            return jsonify({'message': 'Partner profile not found'}), 404

        store_name = data.get('store_name')
        store_address = data.get('store_address', '')

        if not store_name:
            return jsonify({'error': 'Store name is required'}), 400

        store_data = {
            'partner_id': partner['_id'],
            'store_name': store_name.strip(),
            'store_address': store_address.strip(),
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        }

        res = Partner.store_collection.insert_one(store_data)
        return jsonify({'message': 'Store created successfully', 'store_id': str(res.inserted_id)}), 201
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500