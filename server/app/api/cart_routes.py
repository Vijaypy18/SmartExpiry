from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId

from app.models.Cart import Cart
from app.models.Item import Item

cart_bp = Blueprint('cart', __name__, url_prefix='/carts')


# ===================== Helper Functions =====================

def is_valid_object_id(id_string):
    """Validate if a string is a valid MongoDB ObjectId."""
    try:
        ObjectId(id_string)
        return True
    except:
        return False


def error_response(message, status_code):
    """Return standardized error response."""
    return jsonify({'success': False, 'message': message}), status_code


def success_response(data, message="Success", status_code=200):
    """Return standardized success response."""
    return jsonify({
        'success': True,
        'message': message,
        'data': data
    }), status_code


# ===================== Cart Routes =====================

@cart_bp.route('/<store_id>', methods=['GET'])
@jwt_required()
def get_cart(store_id):
    """
    Get store's cart with expired items automatically cleaned up.
    
    GET /carts/<store_id>
    """
    try:
        if not is_valid_object_id(store_id):
            return error_response("Invalid store ID format", 400)
        
        cart = Cart.get_cart(store_id)
        
        if not cart:
            return success_response(None, "Cart not found", 404)
        
        cart_data = {
            'cart_id': str(cart['_id']),
            'store_id': str(cart['store_id']),
            'items': [
                {
                    'item_id': str(item['item_id']),
                    'item_name': item['item_name'],
                    'quantity': item['quantity'],
                    'unit': item['unit'],
                    'unit_price': item['unit_price'],
                    'total_price': item['total_price'],
                    'expiry_date': item['expiry_date'].isoformat(),
                    'max_stock_at_addition': item.get('max_stock_at_addition', 'N/A')
                }
                for item in cart.get('items', [])
            ],
            'total_quantity': cart['total_quantity'],
            'total_price': cart['total_price'],
            'item_count': len(cart.get('items', [])),
            'created_at': cart['created_at'].isoformat(),
            'updated_at': cart['updated_at'].isoformat()
        }
        
        return success_response(cart_data, "Cart retrieved successfully")
        
    except Exception as e:
        print(f"Error in get_cart: {str(e)}")
        return error_response(f"Internal server error: {str(e)}", 500)
    
@cart_bp.route('/user/<user_id>', methods=['GET'])
@jwt_required()
def get_all_user_carts(user_id):
    """
    Get user's cart across all stores.
    
    GET /carts/<user_id>
    """
    try:
        if not is_valid_object_id(user_id):
            return error_response("Invalid user ID format", 400)
        
        carts = Cart.get_all_user_carts(user_id)
        carts_data = []
        for cart in carts:
            carts_data.append({
                'cart_id': str(cart['_id']),
                'store_id': str(cart['store_id']),
                'item_count': len(cart.get('items', [])),
                'items': [
                    {
                        'item_id': str(item['item_id']),
                        'item_name': item['item_name'],
                        'quantity': item['quantity'],
                        'unit': item['unit'],
                        'unit_price': item['unit_price'],
                        'total_price': item['total_price'],
                        'expiry_date': item['expiry_date'].isoformat(),
                        'max_stock_at_addition': item.get('max_stock_at_addition', 'N/A')
                    }
                    for item in cart.get('items', [])
                ],
                'total_quantity': cart['total_quantity'],
                'total_price': cart['total_price'],
                'created_at': cart['created_at'].isoformat(),
                'updated_at': cart['updated_at'].isoformat()
            })
        
        return success_response(carts_data, "User carts retrieved successfully")
        
    except Exception as e:
        print(f"Error in get_user_cart: {str(e)}")
        return error_response(f"Internal server error: {str(e)}", 500)


@cart_bp.route('/<store_id>/summary', methods=['GET'])
@jwt_required()
def get_cart_summary(store_id):
    """
    Get detailed cart summary with expiry information.
    
    GET /carts/<store_id>/summary
    """
    try:
        if not is_valid_object_id(store_id):
            return error_response("Invalid store ID format", 400)
        
        summary = Cart.get_cart_summary(store_id)
        
        if not summary:
            return success_response(None, "Cart not found", 404)
        
        return success_response(summary, "Cart summary retrieved successfully")
        
    except Exception as e:
        print(f"Error in get_cart_summary: {str(e)}")
        return error_response(f"Internal server error: {str(e)}", 500)


@cart_bp.route('/<store_id>/items', methods=['POST'])
@jwt_required()
def add_item_to_cart(store_id):
    """
    Add item to store's cart with stock validation.
    
    POST /carts/<store_id>/items
    Request body:
    {
        "item_id": "item_id_string",
        "quantity": 5
    }
    """
    try:
        if not is_valid_object_id(store_id):
            return error_response("Invalid store ID format", 400)
        
        data = request.get_json()
        if not data:
            return error_response("Request body is required", 400)
        
        item_id = data.get('item_id')
        quantity = data.get('quantity')
        user_id = get_jwt_identity()
        
        # Validation
        if not user_id:
            return error_response(f"Cannot get logged in user", 500)

        if not item_id or quantity is None:
            return error_response("item_id and quantity are required", 400)
        
        if not is_valid_object_id(item_id):
            return error_response("Invalid item ID format", 400)
        
        if not isinstance(quantity, int) or quantity <= 0:
            return error_response("Quantity must be a positive integer", 400)
        
        # Add item to cart
        success, message, cart_item = Cart.add_item_to_cart(store_id, item_id, quantity, user_id)
        
        if not success:
            return error_response(message, 400)
        
        return success_response(cart_item, message, 201)
        
    except Exception as e:
        print(f"Error in add_item_to_cart: {str(e)}")
        return error_response(f"Internal server error: {str(e)}", 500)


@cart_bp.route('/<store_id>/items/<item_id>', methods=['PUT'])
@jwt_required()
def update_item_quantity(store_id, item_id):
    """
    Update quantity of item in cart with stock validation.
    
    PUT /carts/<store_id>/items/<item_id>
    Request body:
    {
        "quantity": 10
    }
    """
    try:
        if not is_valid_object_id(store_id):
            return error_response("Invalid store ID format", 400)
        
        if not is_valid_object_id(item_id):
            return error_response("Invalid item ID format", 400)
        
        data = request.get_json()
        if not data:
            return error_response("Request body is required", 400)
        
        quantity = data.get('quantity')
        
        if quantity is None:
            return error_response("quantity is required", 400)
        
        if not isinstance(quantity, int) or quantity < 0:
            return error_response("Quantity must be a non-negative integer", 400)
        
        # Update quantity
        success, message, updated_item = Cart.update_item_quantity(store_id, item_id, quantity)
        
        if not success:
            return error_response(message, 400)
        
        return success_response(updated_item, message)
        
    except Exception as e:
        print(f"Error in update_item_quantity: {str(e)}")
        return error_response(f"Internal server error: {str(e)}", 500)


@cart_bp.route('/<store_id>/items/<item_id>', methods=['DELETE'])
@jwt_required()
def remove_item_from_cart(store_id, item_id):
    """
    Remove item from store's cart.
    
    DELETE /carts/<store_id>/items/<item_id>
    """
    try:
        if not is_valid_object_id(store_id):
            return error_response("Invalid store ID format", 400)
        
        if not is_valid_object_id(item_id):
            return error_response("Invalid item ID format", 400)
        
        # Remove item
        success, message, removed_item = Cart.remove_item_from_cart(store_id, item_id)
        
        if not success:
            return error_response(message, 400)
        
        return success_response(removed_item, message)
        
    except Exception as e:
        print(f"Error in remove_item_from_cart: {str(e)}")
        return error_response(f"Internal server error: {str(e)}", 500)


@cart_bp.route('/<store_id>', methods=['DELETE'])
@jwt_required()
def empty_cart(store_id):
    """
    Empty all items from store's cart.
    
    DELETE /carts/<store_id>
    """
    try:
        if not is_valid_object_id(store_id):
            return error_response("Invalid store ID format", 400)
        
        # Empty cart
        success, message = Cart.empty_cart(store_id)
        
        if not success:
            return error_response(message, 400)
        
        return success_response(None, message)
        
    except Exception as e:
        print(f"Error in empty_cart: {str(e)}")
        return error_response(f"Internal server error: {str(e)}", 500)


@cart_bp.route('/cleanup/expired', methods=['POST'])
@jwt_required()
def cleanup_expired_items():
    """
    Background task to remove expired items from all carts.
    Should be called periodically via cron job or scheduled task.
    
    POST /carts/cleanup/expired
    """
    try:
        # This endpoint should ideally be restricted to admin or service accounts
        # You may want to add additional authorization checks here
        
        result = Cart.cleanup_expired_items_all_carts()
        
        return success_response(result, "Expired items cleanup completed")
        
    except Exception as e:
        print(f"Error in cleanup_expired_items: {str(e)}")
        return error_response(f"Internal server error: {str(e)}", 500)


# ===================== Admin/Debug Routes =====================

@cart_bp.route('/debug/all', methods=['GET'])
@jwt_required()
def get_all_carts_debug():
    """
    Debug endpoint to retrieve all carts (admin only).
    
    GET /carts/debug/all
    """
    try:
        carts = list(Cart.cart_collection.find({}))
        
        carts_data = []
        for cart in carts:
            carts_data.append({
                'cart_id': str(cart['_id']),
                'store_id': str(cart['store_id']),
                'item_count': len(cart.get('items', [])),
                'total_quantity': cart['total_quantity'],
                'total_price': cart['total_price'],
                'created_at': cart['created_at'].isoformat(),
                'updated_at': cart['updated_at'].isoformat()
            })
        
        return success_response({
            'total_carts': len(carts_data),
            'carts': carts_data
        }, "All carts retrieved successfully")
        
    except Exception as e:
        print(f"Error in get_all_carts_debug: {str(e)}")
        return error_response(f"Internal server error: {str(e)}", 500)
