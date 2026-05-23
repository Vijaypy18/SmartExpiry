"""
PostgreSQL store sync service.
Handles storing and retrieving store data in PostgreSQL for ML and inventory purposes.
"""
import json
from datetime import datetime
from sqlalchemy import text
from app.postgresdb.postgres import engine


class StoreSync:
    """Service to sync store data between MongoDB and PostgreSQL."""

    @staticmethod
    def create_store(store_data: dict) -> bool:
        """
        Create a store in PostgreSQL.
        
        Args:
            store_data: Dictionary containing store information from MongoDB
            
        Returns:
            True if successful, False otherwise
        """
        query = """
            INSERT INTO stores (
                id, name, store_type, city, tier, created_at
            ) VALUES (
                :id, :name, :store_type, :city, :tier, :created_at
            )
            ON CONFLICT (id) DO UPDATE SET
                name = EXCLUDED.name,
                store_type = EXCLUDED.store_type,
                city = EXCLUDED.city,
                tier = EXCLUDED.tier
        """
        
        try:
            with engine.connect() as conn:
                
                # Determine store type from category
                category = store_data.get('category', '')
                store_type = 'restaurant' if category and 'restaurant' in category.lower() else 'grocery'
                
                params = {
                    'id': str(store_data.get('_id', '')),
                    'name': store_data.get('name', ''),
                    'store_type': store_type,
                    'city': store_data.get('address', '')[:100] if store_data.get('address') else None,
                    'tier': 2,
                    'created_at': store_data.get('created_at', datetime.utcnow())
                }
                conn.execute(text(query), params)
                conn.commit()
                return True
        except Exception as e:
            print(f"Error creating store in PostgreSQL: {e}")
            return False

    @staticmethod
    def update_store(store_id: str, update_data: dict) -> bool:
        """
        Update a store in PostgreSQL.
        
        Args:
            store_id: MongoDB store ID
            update_data: Dictionary containing fields to update
            
        Returns:
            True if successful, False otherwise
        """
        query = """
            UPDATE stores SET
                name = COALESCE(:name, name),
                store_type = COALESCE(:store_type, store_type),
                city = COALESCE(:city, city),
                tier = COALESCE(:tier, tier)
            WHERE id = :id
        """
        
        try:
            with engine.connect() as conn:
                params = {'id': store_id}
                
                # Build update fields
                if 'name' in update_data:
                    params['name'] = update_data['name']
                if 'category' in update_data:
                    category = update_data['category']
                    params['store_type'] = 'restaurant' if category and 'restaurant' in category.lower() else 'grocery'
                if 'address' in update_data:
                    params['city'] = update_data['address'][:100]
                
                # Set remaining fields to None if not provided
                for field in ['name', 'store_type', 'city', 'tier']:
                    if field not in params:
                        params[field] = None
                
                conn.execute(text(query), params)
                conn.commit()
                return True
        except Exception as e:
            print(f"Error updating store in PostgreSQL: {e}")
            return False

    @staticmethod
    def get_store(store_id: str) -> dict:
        """
        Get a store from PostgreSQL by ID.
        
        Args:
            store_id: MongoDB store ID
            
        Returns:
            Dictionary containing store data or None
        """
        query = """
            SELECT id, name, store_type, city, tier, created_at
            FROM stores
            WHERE id = :store_id
        """
        
        try:
            with engine.connect() as conn:
                result = conn.execute(text(query), {'store_id': store_id})
                row = result.fetchone()
                if row:
                    return dict(row._mapping)
                return None
        except Exception as e:
            print(f"Error getting store from PostgreSQL: {e}")
            return None

    @staticmethod
    def get_all_stores() -> list:
        """
        Get all stores from PostgreSQL.
        
        Returns:
            List of store dictionaries
        """
        query = """
            SELECT id, name, store_type, city, tier, created_at
            FROM stores
            ORDER BY created_at DESC
        """
        
        try:
            with engine.connect() as conn:
                result = conn.execute(text(query))
                return [dict(row._mapping) for row in result.fetchall()]
        except Exception as e:
            print(f"Error getting stores from PostgreSQL: {e}")
            return []

    @staticmethod
    def delete_store(store_id: str) -> bool:
        """
        Delete a store from PostgreSQL.
        
        Args:
            store_id: MongoDB store ID
            
        Returns:
            True if successful, False otherwise
        """
        query = "DELETE FROM stores WHERE id = :store_id"
        
        try:
            with engine.connect() as conn:
                conn.execute(text(query), {'store_id': store_id})
                conn.commit()
                return True
        except Exception as e:
            print(f"Error deleting store from PostgreSQL: {e}")
            return False