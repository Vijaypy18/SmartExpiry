from app.db import get_db
from datetime import datetime, timedelta
from bson import ObjectId
from flask import jsonify
from pymongo import ReturnDocument

class Item:
    item_collection = get_db().get_collection('items')

    @staticmethod
    def _ensure_indexes():
        """Create necessary indexes for items."""
        coll = Item.item_collection
        try:
            coll.create_index([('store_id', 1)])
            coll.create_index([('expiry_date', 1)])
            coll.create_index([('created_at', 1)])
            coll.create_index([('is_expired', 1)])
            coll.create_index([('stock_quantity', 1)])
        except Exception as e:
            print(f"Error creating item indexes: {e}")

    @staticmethod
    def _parse_number(value, field_name):
        try:
            number = float(value)
        except (TypeError, ValueError):
            raise ValueError(f"{field_name} must be a number")
        if number < 0:
            raise ValueError(f"{field_name} cannot be negative")
        return number

    @staticmethod
    def _parse_int(value, field_name):
        try:
            number = int(value)
        except (TypeError, ValueError):
            raise ValueError(f"{field_name} must be an integer")
        if number < 0:
            raise ValueError(f"{field_name} cannot be negative")
        return number

    @staticmethod
    def _parse_date(date_input):
        """
        Parse date input and return a datetime object.
        
        Args:
            date_input (str or datetime): Date in ISO format (YYYY-MM-DD) or datetime object
            
        Returns:
            datetime: Parsed datetime object at end of day
        """
        if isinstance(date_input, datetime):
            return date_input
        
        if isinstance(date_input, str):
            try:
                # Try parsing ISO format (YYYY-MM-DD)
                parsed = datetime.fromisoformat(date_input)
                # Set to end of day for proper expiry comparison
                return parsed.replace(hour=23, minute=59, second=59)
            except ValueError:
                raise ValueError(f"Invalid date format. Use ISO format: YYYY-MM-DD")
        
        raise TypeError("Date must be string (ISO format) or datetime object")

    @staticmethod
    def create_item(name, description, selling_price, base_price, quantity, unit, stock_quantity, expiry_date, store_id, media=None):
        """
        Create a new item in the database with proper date handling.
        """
        # Parse and validate expiry date
        parsed_expiry = Item._parse_date(expiry_date)
        selling_price = Item._parse_number(selling_price, 'selling_price')
        base_price = Item._parse_number(base_price, 'base_price')
        quantity = Item._parse_number(quantity, 'quantity')
        stock_quantity = Item._parse_int(stock_quantity, 'stock_quantity')
        
        # Check if expiry date is in the past
        is_expired = parsed_expiry < datetime.utcnow()
        
        item_data = {
            'name': name,
            'description': description.strip() if description else '',
            'selling_price': selling_price,
            'base_price': base_price,
            'quantity': quantity,
            'unit': unit,
            'stock_quantity': stock_quantity,
            'expiry_date': parsed_expiry,  # Stored as datetime object
            'is_expired': is_expired,
            'store_id': ObjectId(store_id),
            'media': list(media) if media else [],
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        }
        result = Item.item_collection.insert_one(item_data)
        return str(result.inserted_id)

    @staticmethod
    def find_by_id(item_id):
        """Find an item by its ID."""
        try:
            item = Item.item_collection.find_one({'_id': ObjectId(item_id)})
            return item
        except Exception as e:
            print(f"Error finding item: {str(e)}")
            return None

    @staticmethod
    def find_by_store(store_id):
        """Find active (non-expired) items by store ID."""
        try:
            items = list(Item.item_collection.find({
                'store_id': ObjectId(store_id),
                'is_expired': False,
                'stock_quantity': {'$gt': 0}
            }))
            return items
        except Exception as e:
            print(f"Error finding items by store: {str(e)}")
            return []

    @staticmethod
    def find_expired_items(store_id=None):
        """
        Find all expired items.
        
        Args:
            store_id (str, optional): Filter by specific store
            
        Returns:
            list: List of expired items
        """
        try:
            query = {'is_expired': True}
            if store_id:
                query['store_id'] = ObjectId(store_id)
            
            expired_items = list(Item.item_collection.find(query))
            return expired_items
        except Exception as e:
            print(f"Error finding expired items: {str(e)}")
            return []

    @staticmethod
    def find_expiring_soon(days=3, store_id=None):
        """
        Find items expiring within specified days.
        
        Args:
            days (int): Number of days to check ahead (default: 3)
            store_id (str, optional): Filter by specific store
            
        Returns:
            list: List of items expiring soon
        """
        try:
            now = datetime.utcnow()
            expiry_threshold = now + timedelta(days=days)
            
            query = {
                'is_expired': False,
                'expiry_date': {
                    '$gte': now,
                    '$lte': expiry_threshold
                }
            }
            if store_id:
                query['store_id'] = ObjectId(store_id)
            
            expiring_soon = list(Item.item_collection.find(query).sort('expiry_date', 1))
            return expiring_soon
        except Exception as e:
            print(f"Error finding expiring items: {str(e)}")
            return []

    @staticmethod
    def update_item(item_id, update_data):
        """
        Update an item and refresh expiry status.
        
        Args:
            item_id (str): Item ID
            update_data (dict): Fields to update
            
        Returns:
            dict: Updated item or None
        """
        try:
            # If expiry_date is being updated, parse it
            if 'expiry_date' in update_data:
                update_data['expiry_date'] = Item._parse_date(update_data['expiry_date'])
                update_data['is_expired'] = update_data['expiry_date'] < datetime.utcnow()
            
            update_data['updated_at'] = datetime.utcnow()
            
            updated_item = Item.item_collection.find_one_and_update(
                {'_id': ObjectId(item_id)},
                {'$set': update_data},
                return_document=ReturnDocument.AFTER
            )
            return updated_item
        except Exception as e:
            print(f"Error updating item: {str(e)}")
            return None

    @staticmethod
    def add_media(item_id, links):
        """Append one or more image URLs to item.media array."""
        try:
            clean_links = [u for u in (links or []) if isinstance(u, str) and u.strip()]
            if not clean_links:
                return Item.find_by_id(item_id)
            updated = Item.item_collection.find_one_and_update(
                {'_id': ObjectId(item_id)},
                {
                    '$push': {'media': {'$each': clean_links}},
                    '$set': {'updated_at': datetime.utcnow()}
                },
                return_document=ReturnDocument.AFTER
            )
            return updated
        except Exception as e:
            print(f"Error adding item media: {str(e)}")
            return None

    @staticmethod
    def delete_expired_items(store_id=None):
        """
        Delete all expired items from database.
        
        Args:
            store_id (str, optional): Delete only from specific store
            
        Returns:
            dict: Deletion result with count
        """
        try:
            query = {'is_expired': True}
            if store_id:
                query['store_id'] = ObjectId(store_id)
            
            result = Item.item_collection.delete_many(query)
            return {
                'deleted_count': result.deleted_count,
                'message': f"Deleted {result.deleted_count} expired items"
            }
        except Exception as e:
            print(f"Error deleting expired items: {str(e)}")
            return {'error': str(e), 'deleted_count': 0}

    @staticmethod
    def mark_expired_items():
        """
        Mark items as expired if their expiry_date has passed.
        Run this periodically (e.g., via cron job) to keep expiry status updated.
        
        Returns:
            dict: Update result with count
        """
        try:
            result = Item.item_collection.update_many(
                {
                    'is_expired': False,
                    'expiry_date': {'$lt': datetime.utcnow()}
                },
                {'$set': {'is_expired': True, 'updated_at': datetime.utcnow()}}
            )
            return {
                'modified_count': result.modified_count,
                'message': f"Marked {result.modified_count} items as expired"
            }
        except Exception as e:
            print(f"Error marking expired items: {str(e)}")
            return {'error': str(e), 'modified_count': 0}

    @staticmethod
    def get_item_summary(item_id):
        """
        Get formatted item summary with expiry information.
        
        Args:
            item_id (str): Item ID
            
        Returns:
            dict: Formatted item data or None
        """
        try:
            item = Item.find_by_id(item_id)
            if not item:
                return None
            
            days_until_expiry = (item['expiry_date'] - datetime.utcnow()).days
            
            return {
                'id': str(item['_id']),
                'name': item['name'],
                'description': item['description'],
                'selling_price': item['selling_price'],
                'base_price': item['base_price'],
                'quantity': item['quantity'],
                'unit': item['unit'],
                'stock_quantity': item['stock_quantity'],
                'expiry_date': item['expiry_date'].isoformat(),
                'days_until_expiry': days_until_expiry,
                'is_expired': item['is_expired'],
                'status': 'expired' if item['is_expired'] else ('expiring_soon' if days_until_expiry <= 3 else 'active'),
                'store_id': str(item['store_id']),
                'created_at': item['created_at'].isoformat(),
                'updated_at': item['updated_at'].isoformat()
            }
        except Exception as e:
            print(f"Error getting item summary: {str(e)}")
            return None
