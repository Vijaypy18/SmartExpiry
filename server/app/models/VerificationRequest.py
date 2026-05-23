from app.db import get_db
from datetime import datetime
from pymongo import ReturnDocument, ASCENDING
from bson import ObjectId
from flask import jsonify


class VerificationRequest:
    """Model for managing admin verification requests for partners and stores."""
    verification_collection = get_db().get_collection('verification_requests')

    @staticmethod
    def _ensure_indexes():
        """Create necessary indexes for verification requests."""
        coll = VerificationRequest.verification_collection
        try:
            coll.create_index([('partner_id', ASCENDING)])
            coll.create_index([('status', ASCENDING)])
            coll.create_index([('created_at', ASCENDING)])
            coll.create_index([('store_ids', ASCENDING)])
        except Exception as e:
            return jsonify({'warning': f"Index creation failed: {str(e)}"}), 500

    @staticmethod
    def create_verification_request(partner_id, store_ids, documents):
        """
        Create a new verification request when a partner registers.
        
        Args:
            partner_id: ID of the partner
            store_ids: List of store IDs associated with this partner
            documents: List of document objects from partner
            
        Returns:
            verification_request_id: ID of created request
        """
        request_data = {
            'partner_id': ObjectId(partner_id),
            'store_ids': [ObjectId(store_id) for store_id in store_ids] if store_ids else [],
            'status': 'pending',  # pending, approved, rejected
            'documents': documents,  # Include all documents from partner
            'admin_notes': '',
            'verified_by': None,
            'verified_at': None,
            'rejection_reason': None,
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        }
        result = VerificationRequest.verification_collection.insert_one(request_data)
        return str(result.inserted_id)

    @staticmethod
    def find_by_id(request_id):
        """Find a verification request by ID."""
        try:
            return VerificationRequest.verification_collection.find_one({'_id': ObjectId(request_id)})
        except Exception:
            return None

    @staticmethod
    def find_by_partner_id(partner_id):
        """Find verification requests by partner ID."""
        try:
            return list(VerificationRequest.verification_collection.find(
                {'partner_id': ObjectId(partner_id)}
            ).sort('created_at', -1))
        except Exception:
            return []

    @staticmethod
    def find_all_pending():
        """Get all pending verification requests."""
        try:
            return list(VerificationRequest.verification_collection.find(
                {'status': 'pending'}
            ).sort('created_at', -1))
        except Exception:
            return []

    @staticmethod
    def find_all(status=None, limit=50, skip=0):
        """
        Get all verification requests with optional filtering.
        
        Args:
            status: Filter by status (pending, approved, rejected) or None for all
            limit: Number of requests to return
            skip: Number of requests to skip (pagination)
            
        Returns:
            List of verification requests
        """
        try:
            query = {} if status is None else {'status': status}
            return list(VerificationRequest.verification_collection.find(query)
                       .sort('created_at', -1)
                       .skip(skip)
                       .limit(limit))
        except Exception:
            return []

    @staticmethod
    def approve_request(request_id, admin_id, admin_notes=''):
        """
        Approve a verification request and update partner/store status.
        
        Args:
            request_id: ID of the verification request
            admin_id: ID of the admin approving
            admin_notes: Optional notes from admin
            
        Returns:
            Updated verification request
        """
        try:
            # Get the verification request with partner and store info
            from app.models.Partner import Partner
            from app.models.Store import Store
            from app.models.User import User
            
            verification_request = VerificationRequest.verification_collection.find_one_and_update(
                {'_id': ObjectId(request_id)},
                {
                    '$set': {
                        'status': 'approved',
                        'verified_by': ObjectId(admin_id),
                        'verified_at': datetime.utcnow(),
                        'admin_notes': admin_notes,
                        'updated_at': datetime.utcnow()
                    }
                },
                return_document=ReturnDocument.AFTER
            )
            
            if verification_request:
                # Update partner status and user role
                partner = Partner.find_by_id(str(verification_request['partner_id']))
                if partner:
                    # Update partner verification status
                    Partner.partner_collection.find_one_and_update(
                        {'_id': ObjectId(str(verification_request['partner_id']))},
                        {
                            '$set': {
                                'verification_status': 'approved',
                                'verified_by': ObjectId(admin_id),
                                'verified_at': datetime.utcnow(),
                                'status': 'active'
                            }
                        }
                    )
                    
                    # Update user role to partner
                    User.find_one_and_update(
                        {'_id': partner['user_id']},
                        {'role': 'partner'}
                    )
                
                # Update all associated stores verification status
                for store_id in verification_request.get('store_ids', []):
                    Store.store_collection.find_one_and_update(
                        {'_id': store_id},
                        {
                            '$set': {
                                'verified': True,
                                'verified_by': ObjectId(admin_id),
                                'verified_at': datetime.utcnow()
                            }
                        }
                    )
            
            return verification_request
        except Exception as e:
            print(f"Error approving request: {str(e)}")
            return None

    @staticmethod
    def reject_request(request_id, admin_id, rejection_reason, admin_notes=''):
        """
        Reject a verification request.
        
        Args:
            request_id: ID of the verification request
            admin_id: ID of the admin rejecting
            rejection_reason: Reason for rejection
            admin_notes: Additional notes from admin
            
        Returns:
            Updated verification request
        """
        try:
            from app.models.Partner import Partner
            from app.models.User import User
            
            verification_request = VerificationRequest.verification_collection.find_one_and_update(
                {'_id': ObjectId(request_id)},
                {
                    '$set': {
                        'status': 'rejected',
                        'verified_by': ObjectId(admin_id),
                        'verified_at': datetime.utcnow(),
                        'rejection_reason': rejection_reason,
                        'admin_notes': admin_notes,
                        'updated_at': datetime.utcnow()
                    }
                },
                return_document=ReturnDocument.AFTER
            )
            
            if verification_request:
                # Update partner status back to pending
                partner_id = str(verification_request['partner_id'])
                Partner.partner_collection.find_one_and_update(
                    {'_id': ObjectId(partner_id)},
                    {
                        '$set': {
                            'verification_status': 'rejected',
                            'rejection_reason': rejection_reason,
                            'status': 'rejected'
                        }
                    }
                )
                
                # Update user role back to partner_pending
                partner = Partner.find_by_id(partner_id)
                if partner:
                    User.find_one_and_update(
                        {'_id': partner['user_id']},
                        {'role': 'partner_pending'}
                    )
            
            return verification_request
        except Exception as e:
            print(f"Error rejecting request: {str(e)}")
            return None

    @staticmethod
    def add_admin_notes(request_id, admin_notes):
        """Add or update admin notes on a verification request."""
        try:
            return VerificationRequest.verification_collection.find_one_and_update(
                {'_id': ObjectId(request_id)},
                {
                    '$set': {
                        'admin_notes': admin_notes,
                        'updated_at': datetime.utcnow()
                    }
                },
                return_document=ReturnDocument.AFTER
            )
        except Exception:
            return None

    @staticmethod
    def get_count_by_status(status):
        """Get count of verification requests by status."""
        try:
            return VerificationRequest.verification_collection.count_documents({'status': status})
        except Exception:
            return 0
