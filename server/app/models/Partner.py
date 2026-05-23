from app.db import get_db
from datetime import datetime
from pymongo import ReturnDocument, ASCENDING
from bson import ObjectId
from flask import jsonify

from app.models.User import User

class Partner:
    partner_collection = get_db().get_collection('partners')

    @staticmethod
    def _ensure_indexes():
        coll = Partner.partner_collection
        try:
            coll.create_index([('user_id', ASCENDING)], unique=True)
            coll.create_index([('business_email', ASCENDING)], unique=False)
            coll.create_index([('status', ASCENDING)])
        except Exception as e:
            return jsonify({'warning': f"Index creation failed: {str(e)}"}), 500

    @staticmethod
    def create_partner(user_id, business_name, business_email, business_phone=None, address="", bank_info=None, documents=None):
        if documents is None:
            documents = []
        if bank_info is None:
            bank_info = {}

        if not user_id or not business_name or not business_email:
            return jsonify({'error': 'Missing required fields'}), 400

        partner_data = {
            'user_id': ObjectId(user_id),
            'business_name': business_name.strip(),
            'business_email': business_email.strip(),
            'business_phone': business_phone or '',
            'address': address or '',
            'bank_info': {
                'bank_name': bank_info.get('bank_name', ''),
                'account_holder': bank_info.get('account_holder', ''),
                'last4': (bank_info.get('account_number') or '')[-4:] if bank_info.get('account_number') else '',
                'token_id': bank_info.get('token_id', ''),
                'verification_status': bank_info.get('verification_status', 'pending')
            },
            'documents': [
                {
                    '_id': ObjectId(),
                    'type': d.get('type'),
                    'url': d.get('url'),
                    'filename': d.get('filename', ''),
                    'status': d.get('status', 'pending'),
                    'uploaded_at': datetime.utcnow(),
                    'verifier_id': None,
                    'notes': ''
                } for d in documents
            ],
            'status': 'pending',
            'verification_status': 'pending',  # Admin verification: pending, approved, rejected
            'verified_by': None,
            'verified_at': None,
            'rejection_reason': None,
            'verification_history': [],
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        }
        res = Partner.partner_collection.insert_one(partner_data)
        partner_id = str(res.inserted_id)
        
        # mark user role as partner_pending
        try:
            User.find_one_and_update({'_id': ObjectId(user_id)}, {'role': 'partner_pending'})
        except Exception:
            pass
        
        # Create verification request for admin review
        try:
            from app.models.VerificationRequest import VerificationRequest
            VerificationRequest.create_verification_request(partner_id, [], documents)
        except Exception as e:
            print(f"Warning: Could not create verification request: {str(e)}")
        
        return partner_id

    @staticmethod
    def find_by_user_id(user_id):
        try:
            return Partner.partner_collection.find_one({'user_id': ObjectId(user_id)})
        except Exception:
            return None

    @staticmethod
    def find_by_id(partner_id):
        try:
            return Partner.partner_collection.find_one({'_id': ObjectId(partner_id)})
        except Exception:
            return None

    @staticmethod
    def add_document(partner_id, doc_type, url, filename=''):
        doc = {
            '_id': ObjectId(),
            'type': doc_type,
            'url': url,
            'filename': filename,
            'status': 'pending',
            'uploaded_at': datetime.utcnow(),
            'verifier_id': None,
            'notes': ''
        }
        updated = Partner.partner_collection.find_one_and_update(
            {'_id': ObjectId(partner_id)},
            {
                '$push': {'documents': doc},
                '$set': {'updated_at': datetime.utcnow()}
            },
            return_document=ReturnDocument.AFTER
        )
        return updated

    @staticmethod
    def update_bank_info(partner_id, bank_info):
        masked = {
            'bank_name': bank_info.get('bank_name', ''),
            'account_holder': bank_info.get('account_holder', ''),
            'last4': (bank_info.get('account_number') or '')[-4:] if bank_info.get('account_number') else '',
            'token_id': bank_info.get('token_id', ''),
            'verification_status': bank_info.get('verification_status', 'pending')
        }
        updated = Partner.partner_collection.find_one_and_update(
            {'_id': ObjectId(partner_id)},
            {
                '$set': {'bank_info': masked, 'updated_at': datetime.utcnow()}
            },
            return_document=ReturnDocument.AFTER
        )
        return updated

    @staticmethod
    def verify_document(partner_id, document_id, verifier_id, status, notes=''):
        try:
            updated = Partner.partner_collection.find_one_and_update(
                {'_id': ObjectId(partner_id)},
                {
                    '$set': {
                        'documents.$[elem].status': status,
                        'documents.$[elem].verifier_id': ObjectId(verifier_id),
                        'documents.$[elem].notes': notes,
                        'documents.$[elem].verified_at': datetime.utcnow(),
                        'updated_at': datetime.utcnow()
                    },
                    '$push': {
                        'verification_history': {
                            'action': 'document_verification',
                            'document_id': ObjectId(document_id),
                            'status': status,
                            'verifier_id': ObjectId(verifier_id),
                            'notes': notes,
                            'timestamp': datetime.utcnow()
                        }
                    }
                },
                array_filters=[{'elem._id': ObjectId(document_id)}],
                return_document=ReturnDocument.AFTER
            )
            return updated
        except Exception:
            return None

    @staticmethod
    def set_status(partner_id, status, admin_id=None, notes=''):
        change = {
            'status': status,
            'updated_at': datetime.utcnow()
        }
        push_entry = {
            'action': 'status_change',
            'status': status,
            'admin_id': ObjectId(admin_id) if admin_id else None,
            'notes': notes,
            'timestamp': datetime.utcnow()
        }
        updated = Partner.partner_collection.find_one_and_update(
            {'_id': ObjectId(partner_id)},
            {
                '$set': change,
                '$push': {'verification_history': push_entry}
            },
            return_document=ReturnDocument.AFTER
        )
        # sync user role
        try:
            partner = updated
            if partner:
                uid = partner.get('user_id')
                if status == 'approved':
                    User.find_one_and_update({'_id': uid}, {'role': 'partner'})
                elif status == 'rejected':
                    User.find_one_and_update({'_id': uid}, {'role': 'customer'})
                else:
                    User.find_one_and_update({'_id': uid}, {'role': 'partner_pending'})
        except Exception:
            pass
        return updated

    @staticmethod
    def update_partner(partner_id, update_data):
        update_data['updated_at'] = datetime.utcnow()
        try:
            return Partner.partner_collection.find_one_and_update(
                {'_id': ObjectId(partner_id)},
                {'$set': update_data},
                return_document=ReturnDocument.AFTER
            )
        except Exception:
            return None

    @staticmethod
    def find_one_and_update(filter_query, update_data, return_document=ReturnDocument.AFTER):
        """
        Find and update a partner document in MongoDB.
        
        Args:
            filter_query (dict): MongoDB query filter (e.g., {'_id': ObjectId(id)})
            update_data (dict): Data to update (can be raw data or use operators like {'$set': {...}})
            return_document: ReturnDocument.AFTER or ReturnDocument.BEFORE
        
        Returns:
            dict: Updated partner document or None if not found/error
        """
        try:
            # If update_data doesn't have operators, wrap it in $set
            if update_data and not any(key.startswith('$') for key in update_data.keys()):
                update_data = {'$set': update_data}
            
            updated = Partner.partner_collection.find_one_and_update(
                filter_query,
                update_data,
                return_document=return_document
            )
            return updated
        except Exception:
            return None

# Ensure indexes at import
Partner._ensure_indexes()