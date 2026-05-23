from datetime import datetime

from bson import ObjectId
from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity
from pymongo import ReturnDocument

from app.middleware.admin_middleware import admin_required
from app.models.Partner import Partner
from app.models.Store import Store
from app.models.User import User

admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')


def _store_status(store):
    if store.get('verification_status'):
        return store.get('verification_status')
    return 'approved' if store.get('verified') else 'pending'


def _date(value):
    if hasattr(value, 'isoformat'):
        return value.isoformat()
    return value


def _find_partner_for_store(store):
    for owner_id in store.get('owner_ids', []):
        partner = Partner.find_by_id(str(owner_id))
        if partner:
            return partner
    return None


def _serialize_document(doc):
    links = []
    if doc.get('link'):
        links.append(doc.get('link'))
    if doc.get('url') and doc.get('url') not in links:
        links.append(doc.get('url'))
    links.extend([link for link in doc.get('links', []) if link not in links])

    return {
        '_id': str(doc.get('_id', ObjectId())),
        'type': doc.get('type'),
        'url': links[0] if links else '',
        'link': links[0] if links else '',
        'links': links,
        'filename': doc.get('filename') or doc.get('type') or 'Document',
        'input_value': doc.get('input_value', ''),
        'status': doc.get('status', 'pending'),
        'uploaded_at': _date(doc.get('uploaded_at')),
    }


def _serialize_store_summary(store):
    partner = _find_partner_for_store(store)
    documents = [_serialize_document(doc) for doc in store.get('documents', [])]

    return {
        '_id': str(store['_id']),
        'partner_id': str(partner['_id']) if partner else None,
        'store_ids': [str(store['_id'])],
        'status': _store_status(store),
        'admin_notes': store.get('admin_notes', ''),
        'verified_by': str(store['verified_by']) if store.get('verified_by') else None,
        'verified_at': _date(store.get('verified_at')),
        'rejection_reason': store.get('rejection_reason'),
        'created_at': _date(store.get('created_at')),
        'updated_at': _date(store.get('updated_at')),
        'document_count': sum(max(1, len(doc.get('links', []))) for doc in documents),
        'store_count': 1,
        'partner': {
            '_id': str(partner['_id']),
            'business_name': partner.get('business_name'),
            'business_email': partner.get('business_email'),
            'business_phone': partner.get('business_phone'),
            'address': partner.get('address'),
            'verification_status': partner.get('verification_status'),
        } if partner else None,
        'store': {
            '_id': str(store['_id']),
            'name': store.get('name'),
            'address': store.get('address'),
            'category': store.get('category'),
            'verified': store.get('verified', False),
        },
    }


def _serialize_store_detail(store):
    partner = _find_partner_for_store(store)
    user = User.find_by_id(partner['user_id']) if partner else None
    summary = _serialize_store_summary(store)

    return {
        **summary,
        'partner': summary['partner'],
        'user': {
            '_id': str(user['_id']),
            'name': user.get('name'),
            'email': user.get('email'),
            'phone': user.get('phone'),
            'role': user.get('role'),
        } if user else None,
        'stores': [{
            '_id': str(store['_id']),
            'name': store.get('name'),
            'address': store.get('address'),
            'category': store.get('category'),
            'description': store.get('description', ''),
            'contact': store.get('contact', {}),
            'verified': store.get('verified', False),
            'verification_status': _store_status(store),
            'media': [url for url in store.get('media', []) if isinstance(url, str)],
        }],
        'documents': [_serialize_document(doc) for doc in store.get('documents', [])],
    }


def _store_query_for_status(status):
    if status == 'approved':
        return {'$or': [{'verification_status': 'approved'}, {'verified': True}]}
    if status == 'rejected':
        return {'verification_status': 'rejected'}
    if status == 'pending':
        return {
            'verified': {'$ne': True},
            'verification_status': {'$nin': ['approved', 'rejected']},
        }
    return {}


@admin_bp.route('/verification-requests', methods=['GET'])
@admin_required
def get_verification_requests():
    try:
        status = request.args.get('status') or None
        skip = max(int(request.args.get('skip', 0)), 0)
        limit = min(max(int(request.args.get('limit', 20)), 1), 100)

        query = _store_query_for_status(status)
        stores = list(
            Store.store_collection.find(query)
            .sort('created_at', -1)
            .skip(skip)
            .limit(limit)
        )

        return jsonify({
            'requests': [_serialize_store_summary(store) for store in stores],
            'count': len(stores),
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch requests: {str(e)}'}), 500


@admin_bp.route('/verification-requests/<request_id>', methods=['GET'])
@admin_required
def get_verification_request_detail(request_id):
    try:
        store = Store.find_by_id(request_id)
        if not store:
            return jsonify({'error': 'Store verification request not found'}), 404
        return jsonify(_serialize_store_detail(store)), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch request details: {str(e)}'}), 500


@admin_bp.route('/verification-requests/<request_id>/approve', methods=['POST'])
@admin_required
def approve_verification_request(request_id):
    try:
        admin_id = get_jwt_identity()
        data = request.get_json() or {}
        now = datetime.utcnow()
        store = Store.store_collection.find_one_and_update(
            {'_id': ObjectId(request_id)},
            {'$set': {
                'verified': True,
                'verification_status': 'approved',
                'verified_by': ObjectId(admin_id),
                'verified_at': now,
                'admin_notes': data.get('admin_notes', ''),
                'updated_at': now,
            }},
            return_document=ReturnDocument.AFTER,
        )

        if not store:
            return jsonify({'error': 'Store verification request not found'}), 404

        partner = _find_partner_for_store(store)
        if partner:
            Partner.partner_collection.find_one_and_update(
                {'_id': partner['_id']},
                {'$set': {
                    'verification_status': 'approved',
                    'status': 'active',
                    'verified_by': ObjectId(admin_id),
                    'verified_at': now,
                    'updated_at': now,
                }},
            )
            User.find_one_and_update({'_id': partner['user_id']}, {'role': 'partner'})

        return jsonify({
            'message': 'Store approved',
            'request_id': str(store['_id']),
            'status': 'approved',
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to approve request: {str(e)}'}), 500


@admin_bp.route('/verification-requests/<request_id>/reject', methods=['POST'])
@admin_required
def reject_verification_request(request_id):
    try:
        admin_id = get_jwt_identity()
        data = request.get_json() or {}
        rejection_reason = data.get('rejection_reason', '').strip()
        if not rejection_reason:
            return jsonify({'error': 'rejection_reason is required'}), 400

        now = datetime.utcnow()
        store = Store.store_collection.find_one_and_update(
            {'_id': ObjectId(request_id)},
            {'$set': {
                'verified': False,
                'verification_status': 'rejected',
                'verified_by': ObjectId(admin_id),
                'verified_at': now,
                'rejection_reason': rejection_reason,
                'admin_notes': data.get('admin_notes', ''),
                'updated_at': now,
            }},
            return_document=ReturnDocument.AFTER,
        )

        if not store:
            return jsonify({'error': 'Store verification request not found'}), 404

        partner = _find_partner_for_store(store)
        if partner:
            Partner.partner_collection.find_one_and_update(
                {'_id': partner['_id']},
                {'$set': {
                    'verification_status': 'rejected',
                    'status': 'rejected',
                    'rejection_reason': rejection_reason,
                    'updated_at': now,
                }},
            )

        return jsonify({
            'message': 'Store rejected',
            'request_id': str(store['_id']),
            'status': 'rejected',
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to reject request: {str(e)}'}), 500


@admin_bp.route('/verification-requests/<request_id>/notes', methods=['PUT'])
@admin_required
def update_admin_notes(request_id):
    try:
        data = request.get_json() or {}
        store = Store.store_collection.find_one_and_update(
            {'_id': ObjectId(request_id)},
            {'$set': {
                'admin_notes': data.get('admin_notes', ''),
                'updated_at': datetime.utcnow(),
            }},
            return_document=ReturnDocument.AFTER,
        )

        if not store:
            return jsonify({'error': 'Store verification request not found'}), 404

        return jsonify({
            'message': 'Admin notes updated',
            'request_id': str(store['_id']),
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to update notes: {str(e)}'}), 500


@admin_bp.route('/stats', methods=['GET'])
@admin_required
def get_admin_stats():
    try:
        pending_count = Store.store_collection.count_documents(_store_query_for_status('pending'))
        approved_count = Store.store_collection.count_documents(_store_query_for_status('approved'))
        rejected_count = Store.store_collection.count_documents(_store_query_for_status('rejected'))

        return jsonify({
            'pending': pending_count,
            'approved': approved_count,
            'rejected': rejected_count,
            'total': pending_count + approved_count + rejected_count,
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch stats: {str(e)}'}), 500


@admin_bp.route('/documents/<request_id>', methods=['GET'])
@admin_required
def get_verification_documents(request_id):
    try:
        store = Store.find_by_id(request_id)
        if not store:
            return jsonify({'error': 'Store verification request not found'}), 404

        return jsonify({
            'request_id': str(store['_id']),
            'documents': [_serialize_document(doc) for doc in store.get('documents', [])],
        }), 200
    except Exception as e:
        return jsonify({'error': f'Failed to fetch documents: {str(e)}'}), 500
