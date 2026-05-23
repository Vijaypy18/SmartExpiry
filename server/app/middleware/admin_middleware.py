from flask import jsonify, request
from functools import wraps
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId
from app.models.User import User


def admin_required(fn):
    """
    Decorator to require admin role for a route.
    Must be used after @jwt_required()
    """
    @wraps(fn)
    @jwt_required()
    def decorated_function(*args, **kwargs):
        user_id = get_jwt_identity()
        try:
            user = User.find_by_id(ObjectId(user_id))
            if not user:
                return jsonify({'error': 'User not found'}), 404
            
            if user.get('role') != 'admin':
                return jsonify({'error': 'Admin access required'}), 403
            
            return fn(*args, **kwargs)
        except Exception as e:
            return jsonify({'error': f"Authorization error: {str(e)}"}), 500
    
    return decorated_function
