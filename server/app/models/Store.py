from app.db import get_db
from datetime import datetime
from pymongo import ReturnDocument, ASCENDING, DESCENDING
from bson import ObjectId
from flask import jsonify

# Import PostgreSQL sync service
try:
    from app.services.store_sync import StoreSync
    POSTGRES_SYNC_AVAILABLE = True
except ImportError:
    POSTGRES_SYNC_AVAILABLE = False
    StoreSync = None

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
    def create_restaurant(name, address, owner_id, contact, description=None, location=None, category=None, open_hours=None, documents=None):
        """Create a new restaurant"""
        if location is None:
            location = {'type': 'Point', 'coordinates': [0.0, 0.0]}

        if category is None:
            category = ""

        if open_hours is None:
            open_hours = {}

        if documents is None:
            documents = []
        documents = [
            {
                '_id': ObjectId(),
                'type': doc.get('type'),
                'link': doc.get('link') or doc.get('url', ''),
                'input_value': doc.get('input_value', ''),
                'status': doc.get('status', 'pending'),
                'uploaded_at': datetime.utcnow(),
            }
            for doc in documents
            if isinstance(doc, dict)
        ]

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
            'documents': documents,
            'media': [],
            'verified': False,
            'verification_status': 'pending',
            'verified_by': None,
            'verified_at': None,
            'ratings': {
                'avg_rating': 0.0,
                'num_ratings': 0
            },
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        }
        results = Store.store_collection.insert_one(store_data)
        store_id = str(results.inserted_id)
        
        # Sync to PostgreSQL
        if POSTGRES_SYNC_AVAILABLE:
            store_data['_id'] = ObjectId(store_id)
            StoreSync.create_store(store_data)
        
        return store_id
    
    @staticmethod
    def find_by_id(store_id):
        """Find a restaurant by its ID."""
        try:
            if not isinstance(store_id, ObjectId):
                store_id = ObjectId(store_id)
            return Store.store_collection.find_one({'_id': store_id})
        except Exception:
            return None
        
    @staticmethod
    def fetch_all(verified_only=False):
        """Fetch all stores, optionally returning only verified stores."""
        try:
            query = {'verified': True} if verified_only else {}
            return list(Store.store_collection.find(query))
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
            
            # Sync to PostgreSQL
            if updated_restaurant and POSTGRES_SYNC_AVAILABLE:
                StoreSync.update_store(str(store_id), update_data)
            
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
        
    @staticmethod
    def update_store_status(store_id, verified):
        try:
            if not isinstance(store_id, ObjectId):
                store_id = ObjectId(store_id)
            updated_store = Store.store_collection.find_one_and_update(
                {'_id': store_id},
                {
                    '$set': {
                        'verified': verified,
                        'updated_at': datetime.utcnow()
                    }
                },
                return_document=ReturnDocument.AFTER
            )
            return updated_store
        except Exception:
            return None

    DOC_TYPES_SINGLE = ('fssai_license', 'pan_card', 'bank_account', 'gst_number')
    DOC_TYPE_MENU_IMAGES = 'menu_and_food_images'

    @staticmethod
    def upsert_document(store_id, doc_type, link, input_value=''):
        """
        Upsert a single-document type. Schema: { type, link, input_value }.
        Used for: fssai_license, pan_card, bank_account, gst_number.
        """
        if doc_type not in Store.DOC_TYPES_SINGLE:
            return None
        doc = {
            '_id': ObjectId(),
            'type': doc_type,
            'link': link,
            'input_value': input_value or '',
            'status': 'pending',
            'uploaded_at': datetime.utcnow(),
        }
        try:
            store = Store.store_collection.find_one({'_id': ObjectId(store_id)})
            if not store:
                return None
            docs = store.get('documents', [])
            # Remove existing doc of this type
            docs = [d for d in docs if d.get('type') != doc_type]
            docs.append(doc)
            updated = Store.store_collection.find_one_and_update(
                {'_id': ObjectId(store_id)},
                {'$set': {
                    'documents': docs,
                    'verified': False,
                    'verification_status': 'pending',
                    'updated_at': datetime.utcnow()
                }},
                return_document=ReturnDocument.AFTER
            )
            return updated
        except Exception:
            return None

    @staticmethod
    def upsert_menu_images(store_id, links):
        """
        Upsert menu and food images. Schema: { type: 'menu_and_food_images', links: [url1, url2, ...] }.
        Replaces entire links array.
        """
        try:
            store = Store.store_collection.find_one({'_id': ObjectId(store_id)})
            if not store:
                return None
            docs = store.get('documents', [])
            docs = [d for d in docs if d.get('type') != Store.DOC_TYPE_MENU_IMAGES]
            docs.append({
                '_id': ObjectId(),
                'type': Store.DOC_TYPE_MENU_IMAGES,
                'links': list(links) if links else [],
                'uploaded_at': datetime.utcnow(),
            })
            updated = Store.store_collection.find_one_and_update(
                {'_id': ObjectId(store_id)},
                {'$set': {
                    'documents': docs,
                    'verified': False,
                    'verification_status': 'pending',
                    'updated_at': datetime.utcnow()
                }},
                return_document=ReturnDocument.AFTER
            )
            return updated
        except Exception:
            return None

    @staticmethod
    def add_menu_image(store_id, link):
        """Append a single image link to menu_and_food_images."""
        try:
            store = Store.store_collection.find_one({'_id': ObjectId(store_id)})
            if not store:
                return None
            docs = store.get('documents', [])
            menu_doc = next((d for d in docs if d.get('type') == Store.DOC_TYPE_MENU_IMAGES), None)
            if menu_doc:
                links = list(menu_doc.get('links', [])) + [link]
            else:
                links = [link]
            return Store.upsert_menu_images(store_id, links)
        except Exception:
            return None

    @staticmethod
    def remove_menu_image(store_id, link):
        """Remove a link from menu_and_food_images."""
        try:
            store = Store.store_collection.find_one({'_id': ObjectId(store_id)})
            if not store:
                return None
            docs = store.get('documents', [])
            menu_doc = next((d for d in docs if d.get('type') == Store.DOC_TYPE_MENU_IMAGES), None)
            if not menu_doc:
                return store
            links = [u for u in menu_doc.get('links', []) if u != link]
            return Store.upsert_menu_images(store_id, links)
        except Exception:
            return None

    @staticmethod
    def add_media(store_id, links):
        """Append one or more media URLs to store.media array."""
        try:
            clean_links = [u for u in (links or []) if isinstance(u, str) and u.strip()]
            if not clean_links:
                return Store.store_collection.find_one({'_id': ObjectId(store_id)})
            updated = Store.store_collection.find_one_and_update(
                {'_id': ObjectId(store_id)},
                {
                    '$push': {'media': {'$each': clean_links}},
                    '$set': {'updated_at': datetime.utcnow()}
                },
                return_document=ReturnDocument.AFTER
            )
            return updated
        except Exception:
            return None

    @staticmethod
    def remove_media(store_id, link):
        """Remove a media URL from store.media array."""
        try:
            updated = Store.store_collection.find_one_and_update(
                {'_id': ObjectId(store_id)},
                {
                    '$pull': {'media': link},
                    '$set': {'updated_at': datetime.utcnow()}
                },
                return_document=ReturnDocument.AFTER
            )
            return updated
        except Exception:
            return None
        
# Ensure indexes are created when the module is loaded
Store._ensure_indexes()
