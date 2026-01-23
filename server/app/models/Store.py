from app.db import get_db
from datetime import datetime
from pymongo import ReturnDocument, ASCENDING, DESCENDING
from bson import ObjectId
from flask import jsonify

class Store:
    store_collection = get_db().get_collection('stores')

    @staticmethod
    def _ensure_indexes():
        """Ensure indexes for the restaurant collection."""
        collection = Store.store_collection
        try:
            # Geospatial index for location queries
            collection.create_index([('location', '2dsphere')])
            # Text index for search
            collection.create_index([('name', ASCENDING), ('description', ASCENDING)])
            # Owner lookup
            collection.create_index([('owner_ids', ASCENDING)])
            # Verified restaurants
            collection.create_index([('verified', ASCENDING)])
            # Category search
            collection.create_index([('categories', ASCENDING)])
        except Exception as e:
            return jsonify({'warning': f"Index creation failed: {str(e)}"}), 500
        
    @staticmethod
    def _validate_coordinates(coordinates):
        """Validate that coordinates are in [longitude, latitude] format."""
        if (not isinstance(coordinates, list) or 
            len(coordinates) != 2 or 
            not all(isinstance(coord, (int, float)) for coord in coordinates)):
            raise ValueError("Coordinates must be a list of two numbers: [longitude, latitude]")
        lon, lat = coordinates
        if not (-180 <= lon <= 180) or not (-90 <= lat <= 90):
            raise ValueError("Longitude must be between -180 and 180 and latitude between -90 and 90")
        if not (-90 <= lat <= 90):
            raise ValueError("Latitude must be between -90 and 90")
        return coordinates
    
    @staticmethod
    def create_restaurant(name, address, owner_id, contact, description=None, location=None, category=None, open_hours=None):
        """Create a new restaurant"""
        if location is None:
            location = {'type': 'Point', 'coordinates': [0.0, 0.0]}

        if category is None:
            category = ""

        if open_hours is None:
            open_hours = {}

        if location['type'] != 'Point':
            raise ValueError("Location type must be 'Point'")
        location['coordinates'] = Store._validate_coordinates(location['coordinates'])

        store_data = {
            'name': name,  
            'description': description.strip() if description else '',
            'address': address.strip(),
            'owner_ids': [ObjectId(owner_id)],
            'contact': contact,
            'location': location,
            'open_hours': open_hours,
            'pickup_defaults': {
                'location': address.strip(),
                'time_slots': [],
                'instructions': ''
            },
            'settings': {
                'min_margin_pct': 10,
                'auto_discount_enabled': False,
                'notify_followers': True
            },
            'category': category,
            'media': [],
            'verified': False,
            'ratings': {
                'avg_rating': 0.0,
                'num_ratings': 0
            },
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        }
        results = Store.store_collection.insert_one(store_data)
        return str(results.inserted_id)
    
    @staticmethod
    def find_by_id(store_id):
        """Find a restaurant by its ID."""
        try:
            return Store.store_collection.find_one({'_id': store_id})
        except Exception:
            return None
        
    @staticmethod
    def fetch_all():
        """Fetch all stores."""
        try:
            return list(Store.store_collection.find())
        except Exception:
            return []
    
    @staticmethod
    def find_by_name(name):
        """Find restaurants by name."""
        try:
            return list(Store.store_collection.find({'name': {'$regex': name, '$options': 'i'}}))
        except Exception:
            return None
        
    @staticmethod
    def find_by_owner(owner_id):
        """Find restaurants by owner ID."""
        try:
            return list(Store.store_collection.find({'owner_ids': owner_id}))
        except Exception:
            return []
        
    @staticmethod
    def update_restaurant(store_id, update_data):
        try:
            updated_restaurant = Store.store_collection.find_one_and_update(
                {'_id': store_id},
                {'$set': update_data},
                return_document=ReturnDocument.AFTER
            )
            return updated_restaurant
        except Exception:
            return None
        
    @staticmethod
    def add_owner(store_id, owner_id):
        try:
            updated_store = Store.store_collection.find_one_and_update(
                {'_id': ObjectId(store_id)},
                {
                    '$addToSet': {'owner_ids': owner_id},
                    '$set': {'updated_at': datetime.utcnow()}
                },
                return_document=ReturnDocument.AFTER
            )
            return updated_store
        except Exception:
            return None
        
    @staticmethod
    def remove_owner(store_id, owner_id):
        try:
            updated_store = Store.store_collection.find_one_and_update(
                {'_id': ObjectId(store_id)},
                {
                    '$pull': {'owner_ids': owner_id},
                    '$set': {'updated_at': datetime.utcnow()}
                },
                return_document=ReturnDocument.AFTER
            )
            return updated_store
        except Exception:
            return None
        
# Ensure indexes are created when the module is loaded
Store._ensure_indexes()