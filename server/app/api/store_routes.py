import copy
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId
from datetime import datetime

from app.models.Store import Store
from app.models.Partner import Partner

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
            documents = data.get('documents', None)

            if not user_id:
                return jsonify({'message': 'User Id not found'}), 404
            
            partner = Partner.find_by_user_id(user_id)
            partner_id = partner.get("_id", None)

            if not partner or not partner_id:
                return jsonify({'message': 'Partner account does not exist for creating store'}), 404

            if not name or not address or not contact:
                return jsonify({'message': 'Name, address, and contact are required fields'}), 400
            
            if not isinstance(contact, dict):
                return jsonify({'message': 'Contact information must be provided as a dictionary'}), 400
            

            store_id = Store.create_restaurant(
                name=name,
                address=address,
                owner_id=ObjectId(partner_id),
                contact=contact,
                description=description,
                location=location,
                category=category,
                open_hours=open_hours,
                documents=documents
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
            stores = Store.fetch_all(verified_only=True)
            return jsonify({'stores': [_serialize_store(s) for s in stores]}), 200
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
            return jsonify({'store': _serialize_store(store)}), 200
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
            return jsonify({'stores': [_serialize_store(s) for s in stores]}), 200
        else:
            return jsonify({'error': 'Method not allowed'}), 405
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500
    
@store_bp.route('/update/status/<store_id>', methods=['PUT'])
@jwt_required()
def update_store_status(store_id):
    try:
        if request.method == 'PUT':
            data = request.get_json()
            new_status = data.get('verified', None)

            if new_status is None:
                return jsonify({'message': 'New status not provided'}), 400

            updated_store = Store.update_store_status(ObjectId(store_id), new_status)
            if not updated_store:
                return jsonify({'message': 'Store not found or status unchanged'}), 404

            return jsonify({'message': 'Store status updated successfully'}), 200
        else:
            return jsonify({'error': 'Method not allowed'}), 405
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500

def _serialize_store(store):
    """Serialize store for JSON response."""
    if not store:
        return None
    store = copy.deepcopy(dict(store))
    store['_id'] = str(store['_id'])
    store.pop('owner_ids', None)
    for doc in store.get('documents', []):
        if doc.get('_id'):
            doc['_id'] = str(doc['_id'])
        if doc.get('verifier_id'):
            doc['verifier_id'] = str(doc['verifier_id'])
        if hasattr(doc.get('uploaded_at'), 'isoformat'):
            doc['uploaded_at'] = doc['uploaded_at'].isoformat()
        # Support both 'url' and 'link' for backward compatibility
        if 'link' not in doc and doc.get('url'):
            doc['link'] = doc['url']
    if store.get('verified_by'):
        store['verified_by'] = str(store['verified_by'])
    if store.get('location') and store['location'].get('coordinates'):
        store['location'] = {
            'type': store['location'].get('type', 'Point'),
            'coordinates': list(store['location']['coordinates'])
        }
    for key in ('created_at', 'updated_at'):
        if store.get(key) and hasattr(store[key], 'isoformat'):
            store[key] = store[key].isoformat()
    store['media'] = [u for u in store.get('media', []) if isinstance(u, str)]
    return store


def _get_partner_store(store_id, user_id):
    """Get store if partner owns it."""
    partner = Partner.find_by_user_id(ObjectId(user_id))
    if not partner:
        return None, None
    store = Store.find_by_id(ObjectId(store_id))
    if not store:
        return None, None
    if partner['_id'] not in store.get('owner_ids', []):
        return None, store
    return store, partner


@store_bp.route('/partner/upload', methods=['POST'])
@jwt_required()
def cloudinary_upload():
    """
    Upload file to Cloudinary. Returns secure URL.
    Form-data: file (required)
    """
    try:
        from app.services.cloudinary_service import upload_file
        if 'file' not in request.files:
            return jsonify({'message': 'No file provided'}), 400
        file = request.files['file']
        if not file.filename:
            return jsonify({'message': 'No file selected'}), 400
        result = upload_file(file)
        return jsonify({'success': True, 'url': result['url']}), 200
    except ValueError as e:
        return jsonify({'message': str(e)}), 400
    except Exception as e:
        return jsonify({'error': f"Upload failed: {str(e)}"}), 500


@store_bp.route('/partner/<store_id>', methods=['GET', 'PUT'])
@jwt_required()
def partner_store_profile(store_id):
    """Get or update partner's store profile."""
    try:
        user_id = get_jwt_identity()
        store, _ = _get_partner_store(store_id, user_id)
        if not store:
            return jsonify({'message': 'Store not found or access denied'}), 404

        if request.method == 'GET':
            return jsonify({'success': True, 'store': _serialize_store(store)}), 200

        if request.method == 'PUT':
            data = request.get_json()
            update_data = {'updated_at': datetime.utcnow()}

            allowed = ['contact', 'description', 'address', 'location', 'open_hours', 'pickup_defaults']
            for field in allowed:
                if field in data:
                    if field == 'contact' and not isinstance(data[field], dict):
                        return jsonify({'message': 'Contact must be a dict with email and phone'}), 400
                    if field == 'location':
                        loc = data[field]
                        if loc and loc.get('type') == 'Point' and loc.get('coordinates'):
                            try:
                                loc['coordinates'] = Store._validate_coordinates(loc['coordinates'])
                            except ValueError as e:
                                return jsonify({'message': str(e)}), 400
                    update_data[field] = data[field]

            if len(update_data) == 1:
                return jsonify({'message': 'No valid fields to update'}), 400

            updated = Store.update_restaurant(ObjectId(store_id), update_data)
            return jsonify({'success': True, 'store': _serialize_store(updated)}), 200
    except Exception as e:
        return jsonify({'error': f"Internal Server Error: {str(e)}"}), 500


@store_bp.route('/partner/<store_id>/documents', methods=['PUT'])
@jwt_required()
def upsert_store_document(store_id):
    """
    Upsert a document. Body: { type, link, input_value }.
    Types: fssai_license, pan_card, bank_account, gst_number.
    For menu_and_food_images use /documents/menu-images.
    """
    try:
        user_id = get_jwt_identity()
        store, _ = _get_partner_store(store_id, user_id)
        if not store:
            return jsonify({'message': 'Store not found or access denied'}), 404

        data = request.get_json()
        doc_type = data.get('type')
        link = data.get('link')
        input_value = data.get('input_value', '')

        if not doc_type or not link:
            return jsonify({'message': 'Document type and link are required'}), 400
        if doc_type not in Store.DOC_TYPES_SINGLE:
            return jsonify({'message': f'Invalid type. Use: {", ".join(Store.DOC_TYPES_SINGLE)}'}), 400

        updated = Store.upsert_document(store_id, doc_type, link, input_value)
        if not updated:
            return jsonify({'message': 'Failed to save document'}), 500
        return jsonify({'success': True, 'store': _serialize_store(updated)}), 200
    except Exception as e:
        return jsonify({'error': f"Internal Server Error: {str(e)}"}), 500


@store_bp.route('/partner/<store_id>/documents/menu-images', methods=['POST', 'PUT', 'DELETE'])
@jwt_required()
def store_menu_images(store_id):
    """
    POST: Upload file(s) to Cloudinary and append to menu images. Form-data: file or files[].
    PUT: Replace all menu images. Body: { links: [url1, url2, ...] } or Form-data: files.
    DELETE: Body: { link } - remove one image.
    """
    try:
        from app.services.cloudinary_service import upload_file
        user_id = get_jwt_identity()
        store, _ = _get_partner_store(store_id, user_id)
        if not store:
            return jsonify({'message': 'Store not found or access denied'}), 404

        if request.method == 'POST':
            files = request.files.getlist('files') or request.files.getlist('file')
            if not files or (len(files) == 1 and not files[0].filename):
                return jsonify({'message': 'No file(s) provided'}), 400
            links = []
            for f in files:
                if f.filename:
                    result = upload_file(f, folder='store_menu_images')
                    links.append(result['url'])
            for link in links:
                Store.add_menu_image(store_id, link)
            updated = Store.store_collection.find_one({'_id': ObjectId(store_id)})
            return jsonify({'success': True, 'store': _serialize_store(updated)}), 201

        if request.method == 'PUT':
            if request.is_json:
                data = request.get_json()
                links = data.get('links', [])
            else:
                files = request.files.getlist('files') or request.files.getlist('file')
                links = []
                for f in files:
                    if f.filename:
                        result = upload_file(f, folder='store_menu_images')
                        links.append(result['url'])
            updated = Store.upsert_menu_images(store_id, links)
            return jsonify({'success': True, 'store': _serialize_store(updated)}), 200

        if request.method == 'DELETE':
            data = request.get_json()
            link = data.get('link')
            if not link:
                return jsonify({'message': 'link is required'}), 400
            updated = Store.remove_menu_image(store_id, link)
            return jsonify({'success': True, 'store': _serialize_store(updated)}), 200
    except Exception as e:
        return jsonify({'error': f"Internal Server Error: {str(e)}"}), 500


@store_bp.route('/partner/<store_id>/media/upload', methods=['POST'])
@jwt_required()
def upload_store_media(store_id):
    """
    Upload one or more store media images to Cloudinary and save only URLs in store.media.
    Form-data: files[] or file
    """
    try:
        from app.services.cloudinary_service import upload_file
        user_id = get_jwt_identity()
        store, _ = _get_partner_store(store_id, user_id)
        if not store:
            return jsonify({'message': 'Store not found or access denied'}), 404

        files = request.files.getlist('files') or request.files.getlist('file')
        if not files or (len(files) == 1 and not files[0].filename):
            return jsonify({'message': 'No file(s) provided'}), 400

        links = []
        for f in files:
            if f.filename:
                result = upload_file(f, folder='store_media')
                links.append(result['url'])

        updated = Store.add_media(store_id, links)
        return jsonify({'success': True, 'store': _serialize_store(updated)}), 201
    except Exception as e:
        return jsonify({'error': f"Internal Server Error: {str(e)}"}), 500


@store_bp.route('/partner/<store_id>/media', methods=['DELETE'])
@jwt_required()
def delete_store_media(store_id):
    """Remove one media URL from store.media array."""
    try:
        user_id = get_jwt_identity()
        store, _ = _get_partner_store(store_id, user_id)
        if not store:
            return jsonify({'message': 'Store not found or access denied'}), 404

        data = request.get_json() or {}
        link = data.get('link')
        if not link:
            return jsonify({'message': 'link is required'}), 400

        updated = Store.remove_media(store_id, link)
        return jsonify({'success': True, 'store': _serialize_store(updated)}), 200
    except Exception as e:
        return jsonify({'error': f"Internal Server Error: {str(e)}"}), 500


@store_bp.route('/partner/all', methods=['GET'])
@jwt_required()
def get_all_partner_stores():
    try:
        if request.method == 'GET':
            user_id = get_jwt_identity()
            partner = Partner.find_by_user_id(ObjectId(user_id))
            if not partner:
                return jsonify({'message': 'Partner profile not found'}), 404

            stores = Store.find_by_owner(partner['_id'])
            return jsonify({'stores': [_serialize_store(s) for s in stores]}), 200
        else:
            return jsonify({'error': 'Method not allowed'}), 405
    except Exception as e:
        return jsonify({'error': f"Internal Server Error : {str(e)}"}), 500