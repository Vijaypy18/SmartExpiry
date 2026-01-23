from app.db import get_db
from datetime import datetime
from bson import ObjectId
from flask import jsonify

class Item:
    item_collection = get_db().get_collection('items')

    @staticmethod
    def create_item(name, description, selling_price, base_price, quantity, unit, stock_quantity, expiry_date, store_id):
        """Create a new item in the database."""
        item_data = {
            'name': name,
            'description': description.strip() if description else '',
            'selling_price': selling_price,
            'base_price': base_price,
            'quantity': quantity,
            'unit': unit,
            'stock_quantity': stock_quantity,
            'expiry_date': expiry_date,
            'store_id': ObjectId(store_id),
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        }
        result = Item.item_collection.insert_one(item_data)
        return str(result.inserted_id)

    @staticmethod
    def find_by_id(item_id):
        """Find an item by its ID."""
        item = Item.item_collection.find_one({'_id': ObjectId(item_id)})
        return item

    @staticmethod
    def find_by_store(store_id):
        """Find items by store ID."""
        items = list(Item.item_collection.find({'store_id': ObjectId(store_id)}))
        return items