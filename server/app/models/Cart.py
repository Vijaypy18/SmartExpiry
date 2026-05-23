from app.db import get_db
from app.models.Item import Item
from datetime import datetime
from bson import ObjectId
from pymongo import ReturnDocument, ASCENDING
from flask import jsonify
from flask_jwt_extended import get_jwt_identity

class Cart:
    cart_collection = get_db().get_collection('carts')

    @staticmethod
    def _ensure_indexes():
        """Create necessary indexes for carts."""
        coll = Cart.cart_collection
        try:
            # Drop incorrect unique index on store_id alone if it exists
            for index_name, index_info in coll.index_information().items():
                if index_info.get('key') == [('store_id', 1)] and index_info.get('unique'):
                    coll.drop_index(index_name)
                    break
        except Exception as e:
            print(f"Error dropping incorrect store_id unique index: {e}")
        
        try:
            coll.create_index([('store_id', 1), ('customer_id', 1)], unique=True)  # One cart per store per customer
            coll.create_index([('customer_id', 1)])
            coll.create_index([('updated_at', 1)])
            coll.create_index([('items.item_id', 1)])
            coll.create_index([('items.expiry_date', 1)])
        except Exception as e:
            print(f"Error creating cart indexes: {e}")

    @staticmethod
    def _validate_stock(item_id, requested_quantity, store_id):
        """
        Validate that the requested quantity doesn't exceed max stock.
        
        Args:
            item_id (str): Item ID
            requested_quantity (int): Quantity being requested
            store_id (str): Store ID
            
        Returns:
            tuple: (is_valid, max_stock, message)
        """
        item = Item.find_by_id(item_id)
        if not item:
            return False, 0, "Item not found"
        
        if item['is_expired']:
            return False, 0, "Item has expired"
        
        if requested_quantity > item['stock_quantity']:
            return False, item['stock_quantity'], f"Requested quantity exceeds available stock. Max: {item['stock_quantity']}"
        
        return True, item['stock_quantity'], "Valid"

    @staticmethod
    def _remove_expired_items(cart):
        """
        Remove expired items from cart.
        
        Args:
            cart (dict): Cart document
            
        Returns:
            tuple: (updated_items, removed_count, removed_items_info)
        """
        now = datetime.utcnow()
        active_items = []
        removed_count = 0
        removed_items_info = []
        
        for cart_item in cart.get('items', []):
            item = Item.find_by_id(str(cart_item['item_id']))
            
            # Remove if item is expired or no longer exists in stock
            if not item or item['is_expired'] or item['expiry_date'] < now:
                removed_count += 1
                removed_items_info.append({
                    'item_id': str(cart_item['item_id']),
                    'item_name': cart_item.get('item_name', 'Unknown'),
                    'quantity': cart_item['quantity'],
                    'reason': 'expired' if item and item['is_expired'] else 'no longer available'
                })
            else:
                active_items.append(cart_item)
        
        return active_items, removed_count, removed_items_info

    @staticmethod
    def get_or_create_store_cart(store_id, customer_id=None):
        """
        Get existing cart for store and customer or create new one.
        Each customer has one cart per store.
        
        Args:
            store_id (str): Store ID
            customer_id (str, optional): Customer ID
            
        Returns:
            dict: Cart document or None
        """
        try:
            store_id_obj = ObjectId(store_id)
            
            # Try to find existing cart for store and customer
            query = {'store_id': store_id_obj}
            if customer_id:
                query['customer_id'] = ObjectId(customer_id)
            cart = Cart.cart_collection.find_one(query)
            
            if cart:
                # Clean expired items from existing cart
                active_items, removed_count, _ = Cart._remove_expired_items(cart)
                
                if removed_count > 0:
                    cart['items'] = active_items
                    cart['updated_at'] = datetime.utcnow()
                    Cart.cart_collection.update_one(
                        {'_id': cart['_id']},
                        {'$set': {'items': active_items, 'updated_at': datetime.utcnow()}}
                    )
                print("Existing cart found and returned", cart)
                return cart
            print("New cart is created")
            # Create new cart if doesn't exist
            cart_data = {
                'store_id': store_id_obj,
                'customer_id': ObjectId(customer_id) if customer_id else None,
                'items': [],
                'total_price': 0.0,
                'total_quantity': 0,
                'created_at': datetime.utcnow(),
                'updated_at': datetime.utcnow()
            }
            
            result = Cart.cart_collection.insert_one(cart_data)
            cart_data['_id'] = result.inserted_id
            return cart_data
            
        except Exception as e:
            print(f"Error getting or creating cart: {str(e)}")
            return None

    @staticmethod
    def add_item_to_cart(store_id, item_id, quantity, user_id):
        """
        Add item to store's cart or update quantity if already exists.
        Validates against max stock quantity.
        
        Args:
            store_id (str): Store ID
            item_id (str): Item ID to add
            quantity (int): Quantity to add
            
        Returns:
            tuple: (success, message, cart_item)
        """
        try:
            # Validate stock
            is_valid, max_stock, validation_msg = Cart._validate_stock(item_id, quantity, store_id)
            if not is_valid:
                return False, validation_msg, None
            
            store_id_obj = ObjectId(store_id)
            item_id_obj = item_id
            
            # Get item details
            item = Item.find_by_id(item_id)
            if not item:
                return False, "Item not found", None
            
            # Get or create cart
            cart = Cart.get_or_create_store_cart(store_id, user_id)
            print("Cart created")
            if not cart:
                return False, "Failed to get/create cart", None
            
            # Check if item already exists in cart
            existing_item_index = None
            for idx, cart_item in enumerate(cart.get('items', [])):
                if cart_item['item_id'] == item_id_obj:
                    existing_item_index = idx
                    break
            print("Existing item index:", existing_item_index)
            if existing_item_index is not None:
                # Update existing item
                old_quantity = cart['items'][existing_item_index]['quantity']
                new_quantity = old_quantity + quantity
                
                # Ensure new quantity doesn't exceed max stock
                if new_quantity > max_stock:
                    return False, f"Total quantity would exceed max stock ({max_stock}). Current: {old_quantity}, Requested: +{quantity}", None
                
                cart['items'][existing_item_index]['quantity'] = new_quantity
                cart['items'][existing_item_index]['total_price'] = new_quantity * item['selling_price']
                cart['items'][existing_item_index]['updated_at'] = datetime.utcnow()
                cart['items'][existing_item_index]['max_stock_at_addition'] = max_stock  # Track max stock
                
            else:
                # Add new item
                new_cart_item = {
                    'item_id': item_id_obj,
                    'item_name': item['name'],
                    'quantity': quantity,
                    'unit': item['unit'],
                    'unit_price': item['selling_price'],
                    'total_price': quantity * item['selling_price'],
                    'expiry_date': item['expiry_date'],
                    'max_stock_at_addition': max_stock,  # Track max stock when added
                    'added_at': datetime.utcnow(),
                    'updated_at': datetime.utcnow()
                }
                cart['items'].append(new_cart_item)
                print("Item added to cart items list", cart['items'])
                print("cart id", cart['_id'])
            # Recalculate totals
            cart['total_quantity'] = sum(item['quantity'] for item in cart['items'])
            cart['total_price'] = sum(item['total_price'] for item in cart['items'])
            cart['updated_at'] = datetime.utcnow()
            
            # Update cart in database
            updated_cart = Cart.cart_collection.find_one_and_update(
                {'_id': cart['_id']},
                {'$set': {
                    'items': cart['items'],
                    'total_quantity': cart['total_quantity'],
                    'total_price': cart['total_price'],
                    'updated_at': cart['updated_at']
                }},
                return_document=ReturnDocument.AFTER
            )
            print("Cart updated in database", updated_cart)
            if not updated_cart:
                print(f"Failed to persist cart update for cart_id={cart.get('_id')}")
                return False, "Failed to update cart in database", None

            return True, f"Item added successfully. Max stock: {max_stock}", {
                'item_id': str(item_id_obj),
                'item_name': item['name'],
                'quantity': quantity,
                'unit_price': item['selling_price'],
                'total_price': quantity * item['selling_price'],
                'max_stock': max_stock
            }
            
        except Exception as e:
            print(f"Error adding item to cart: {str(e)}")
            return False, f"Error: {str(e)}", None
        
    @staticmethod
    def get_all_user_carts(user_id):
        """
        Get all carts associated with a user.
        
        Args:
            user_id (str): User ID
            
        Returns:
            list: List of cart documents
        """
        try:
            user_id_obj = ObjectId(user_id)
            carts = list(Cart.cart_collection.find({'customer_id': user_id_obj}))
            return carts
        except Exception as e:
            print(f"Error getting user carts: {str(e)}")
            return []

    @staticmethod
    def update_item_quantity(store_id, item_id, new_quantity):
        """
        Update quantity of item in cart.
        Validates that new quantity doesn't exceed max stock.
        
        Args:
            store_id (str): Store ID
            item_id (str): Item ID
            new_quantity (int): New quantity
            
        Returns:
            tuple: (success, message, updated_item)
        """
        try:
            if new_quantity <= 0:
                return Cart.remove_item_from_cart(store_id, item_id)
            
            # Validate stock
            is_valid, max_stock, validation_msg = Cart._validate_stock(item_id, new_quantity, store_id)
            if not is_valid:
                return False, validation_msg, None
            
            store_id_obj = ObjectId(store_id)
            item_id_obj = ObjectId(item_id)

            # Scope cart lookup to the current customer to avoid mixing carts across users
            customer_id = get_jwt_identity()
            if not customer_id:
                return False, "Cannot determine user", None
            customer_id_obj = ObjectId(customer_id)

            cart = Cart.cart_collection.find_one({'store_id': store_id_obj, 'customer_id': customer_id_obj})
            if not cart:
                return False, "Cart not found", None
            
            # Find item in cart
            item_index = None
            for idx, cart_item in enumerate(cart['items']):
                if str(cart_item['item_id']) == str(item_id):
                    item_index = idx
                    break
            if item_index is None:
                return False, "Item not in cart", None
            
            # Get item details
            item = Item.find_by_id(item_id)
            if not item:
                return False, "Item not found", None
            
            # Update quantity
            cart['items'][item_index]['quantity'] = new_quantity
            cart['items'][item_index]['total_price'] = new_quantity * item['selling_price']
            cart['items'][item_index]['updated_at'] = datetime.utcnow()
            
            # Recalculate totals
            cart['total_quantity'] = sum(item['quantity'] for item in cart['items'])
            cart['total_price'] = sum(item['total_price'] for item in cart['items'])
            cart['updated_at'] = datetime.utcnow()
            
            # Update in database
            updated_cart = Cart.cart_collection.find_one_and_update(
                {'_id': cart['_id']},
                {'$set': {
                    'items': cart['items'],
                    'total_quantity': cart['total_quantity'],
                    'total_price': cart['total_price'],
                    'updated_at': cart['updated_at']
                }},
                return_document=ReturnDocument.AFTER
            )

            if not updated_cart:
                print(f"Failed to persist quantity update for cart_id={cart.get('_id')}")
                return False, "Failed to update cart in database", None

            return True, "Quantity updated successfully", {
                'item_id': str(item_id_obj),
                'quantity': new_quantity,
                'total_price': new_quantity * item['selling_price'],
                'max_stock': max_stock
            }
            
        except Exception as e:
            print(f"Error updating item quantity: {str(e)}")
            return False, f"Error: {str(e)}", None

    @staticmethod
    def remove_item_from_cart(store_id, item_id):
        """
        Remove item from store's cart.
        
        Args:
            store_id (str): Store ID
            item_id (str): Item ID to remove
            
        Returns:
            tuple: (success, message, removed_item)
        """
        try:
            store_id_obj = ObjectId(store_id)
            item_id_obj = ObjectId(item_id)

            # Scope cart lookup to current customer
            customer_id = get_jwt_identity()
            if not customer_id:
                return False, "Cannot determine user", None
            customer_id_obj = ObjectId(customer_id)

            cart = Cart.cart_collection.find_one({'store_id': store_id_obj, 'customer_id': customer_id_obj})
            if not cart:
                return False, "Cart not found", None
            
            # Find and remove item
            removed_item = None
            cart['items'] = [
                item for item in cart['items']
                if item['item_id'] != item_id_obj or (removed_item := item) is None
            ]
            
            if removed_item is None:
                return False, "Item not in cart", None
            
            # Recalculate totals
            cart['total_quantity'] = sum(item['quantity'] for item in cart['items'])
            cart['total_price'] = sum(item['total_price'] for item in cart['items'])
            cart['updated_at'] = datetime.utcnow()
            
            # Update in database
            Cart.cart_collection.update_one(
                {'_id': cart['_id']},
                {'$set': {
                    'items': cart['items'],
                    'total_quantity': cart['total_quantity'],
                    'total_price': cart['total_price'],
                    'updated_at': cart['updated_at']
                }}
            )
            
            return True, "Item removed from cart", {
                'item_id': str(item_id_obj),
                'item_name': removed_item['item_name'],
                'quantity': removed_item['quantity']
            }
            
        except Exception as e:
            print(f"Error removing item from cart: {str(e)}")
            return False, f"Error: {str(e)}", None

    @staticmethod
    def get_cart(store_id):
        """
        Get user's cart for the store with expired items cleaned up.
        
        Args:
            store_id (str): Store ID
            
        Returns:
            dict: Cart document or None
        """
        try:
            customer_id = get_jwt_identity()
            store_id_obj = ObjectId(store_id)
            customer_id_obj = ObjectId(customer_id)
            cart = Cart.cart_collection.find_one({'store_id': store_id_obj, 'customer_id': customer_id_obj})
            
            if not cart:
                return None
            
            # Clean expired items
            active_items, removed_count, removed_items_info = Cart._remove_expired_items(cart)
            
            if removed_count > 0:
                cart['items'] = active_items
                cart['total_quantity'] = sum(item['quantity'] for item in active_items)
                cart['total_price'] = sum(item['total_price'] for item in active_items)
                cart['updated_at'] = datetime.utcnow()
                
                Cart.cart_collection.update_one(
                    {'_id': cart['_id']},
                    {'$set': {
                        'items': active_items,
                        'total_quantity': cart['total_quantity'],
                        'total_price': cart['total_price'],
                        'updated_at': cart['updated_at']
                    }}
                )
            
            return cart
            
        except Exception as e:
            print(f"Error getting cart: {str(e)}")
            return None

    @staticmethod
    def empty_cart(store_id):
        """
        Empty all items from store's cart.
        
        Args:
            store_id (str): Store ID
            
        Returns:
            tuple: (success, message)
        """
        try:
            store_id_obj = ObjectId(store_id)

            # Scope empty operation to current customer's cart only
            customer_id = get_jwt_identity()
            if not customer_id:
                return False, "Cannot determine user"
            customer_id_obj = ObjectId(customer_id)

            result = Cart.cart_collection.update_one(
                {'store_id': store_id_obj, 'customer_id': customer_id_obj},
                {'$set': {
                    'items': [],
                    'total_quantity': 0,
                    'total_price': 0.0,
                    'updated_at': datetime.utcnow()
                }}
            )
            
            if result.matched_count == 0:
                return False, "Cart not found"
            
            return True, "Cart emptied successfully"
            
        except Exception as e:
            print(f"Error emptying cart: {str(e)}")
            return False, f"Error: {str(e)}"

    @staticmethod
    def get_cart_summary(store_id):
        """
        Get formatted cart summary with all details.
        
        Args:
            store_id (str): Store ID
            
        Returns:
            dict: Formatted cart summary or None
        """
        try:
            cart = Cart.get_cart(store_id)
            if not cart:
                return None
            
            formatted_items = []
            for item in cart.get('items', []):
                days_until_expiry = (item['expiry_date'] - datetime.utcnow()).days
                formatted_items.append({
                    'item_id': str(item['item_id']),
                    'item_name': item['item_name'],
                    'quantity': item['quantity'],
                    'unit': item['unit'],
                    'unit_price': item['unit_price'],
                    'total_price': item['total_price'],
                    'max_stock_at_addition': item.get('max_stock_at_addition', 'N/A'),
                    'expiry_date': item['expiry_date'].isoformat(),
                    'days_until_expiry': days_until_expiry,
                    'added_at': item['added_at'].isoformat()
                })
            
            return {
                'cart_id': str(cart['_id']),
                'store_id': str(cart['store_id']),
                'items': formatted_items,
                'total_quantity': cart['total_quantity'],
                'total_price': cart['total_price'],
                'item_count': len(formatted_items),
                'created_at': cart['created_at'].isoformat(),
                'updated_at': cart['updated_at'].isoformat()
            }
            
        except Exception as e:
            print(f"Error getting cart summary: {str(e)}")
            return None

    @staticmethod
    def cleanup_expired_items_all_carts():
        """
        Background task to clean expired items from all carts.
        Should be called periodically via cron job.
        
        Returns:
            dict: Cleanup statistics
        """
        try:
            carts = list(Cart.cart_collection.find({}))
            total_removed = 0
            carts_affected = 0
            
            for cart in carts:
                active_items, removed_count, _ = Cart._remove_expired_items(cart)
                
                if removed_count > 0:
                    cart['items'] = active_items
                    cart['total_quantity'] = sum(item['quantity'] for item in active_items)
                    cart['total_price'] = sum(item['total_price'] for item in active_items)
                    cart['updated_at'] = datetime.utcnow()
                    
                    Cart.cart_collection.update_one(
                        {'_id': cart['_id']},
                        {'$set': {
                            'items': active_items,
                            'total_quantity': cart['total_quantity'],
                            'total_price': cart['total_price'],
                            'updated_at': cart['updated_at']
                        }}
                    )
                    
                    total_removed += removed_count
                    carts_affected += 1
            
            return {
                'success': True,
                'carts_checked': len(carts),
                'carts_affected': carts_affected,
                'total_items_removed': total_removed,
                'timestamp': datetime.utcnow().isoformat()
            }
            
        except Exception as e:
            print(f"Error in cleanup_expired_items_all_carts: {str(e)}")
            return {
                'success': False,
                'error': str(e),
                'timestamp': datetime.utcnow().isoformat()
            }
