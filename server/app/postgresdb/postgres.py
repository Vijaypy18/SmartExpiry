"""
Single SQLAlchemy engine instance used across the entire Flask app.
Import `engine` wherever you need a PG connection.
"""
import os
from sqlalchemy import create_engine

from dotenv import load_dotenv
load_dotenv()

DATABASE_URL = os.environ.get(
    'DATABASE_URL',
    'postgresql://postgres:password@localhost:5432/food_waste_db_for_ml'
)

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,   # drops stale connections automatically
    pool_size=5,
    max_overflow=10
)