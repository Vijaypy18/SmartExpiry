from ast import Store
import os
import traceback
from flask import Flask
from app.config import Config
from app.db import init_db
from flask_cors import CORS
from flask_jwt_extended import JWTManager

from dotenv import load_dotenv
load_dotenv()

def create_app():
    try:
        print("STEP 1: Creating Flask app")
        app = Flask(__name__)
        print("STEP 2: Loading config")
        app.config.from_object(Config)
        print("STEP 3: Initializing DB")
        init_db(app)
        print("STEP 4: Setting CORS")
        CORS(app, supports_credentials=True, resources={r"/api/*": {"origins": [
            os.getenv("FRONTEND_URL", "http://localhost:5173")
        ]}})
        print("STEP 5: JWT Setup")
        jwt = JWTManager(app)
        print("STEP 6: Auth Blueprint Import")
        from app.api.auth_routes import auth_bp
        print("STEP 7: User Blueprint Import")
        from app.api.user_routes import user_bp
        print("STEP 8: Store Blueprint Import")
        from app.api.store_routes import store_bp
        print("STEP 9: Item Blueprint Import")
        from app.api.item_routes import item_bp
        print("STEP 10: Cart Blueprint Import")
        from app.api.cart_routes import cart_bp
        print("STEP 11: Partner Blueprint Import")
        from app.api.partner_routes import partner_bp
        print("STEP 12: Inventory Blueprint Import")
        from app.api.inventory_routes import inventory_bp
        print("STEP 13: Admin Blueprint Import")
        from app.api.admin_routes import admin_bp

        # from app.models.Store import Store
        # from app.models.Partner import Partner
        # from app.models.Cart import Cart
        # from app.models.Item import Item
        # from app.models.User import User
        # from app.models.VerificationRequest import VerificationRequest
        
        # Store._ensure_indexes()
        # Partner._ensure_indexes()
        # Cart._ensure_indexes()
        # Item._ensure_indexes()
        # User._ensure_indexes()
        # VerificationRequest._ensure_indexes()

        print("STEP 14: Registering Blueprints")
        app.register_blueprint(auth_bp, url_prefix='/api/auth')
        print("STEP 15: Registering User Blueprint")
        app.register_blueprint(user_bp, url_prefix='/api/user')
        print("STEP 16: Registering Store Blueprint")
        app.register_blueprint(store_bp, url_prefix='/api/store')
        print("STEP 17: Registering Item Blueprint")
        app.register_blueprint(item_bp, url_prefix='/api/item')
        print("STEP 18: Registering Cart Blueprint")
        app.register_blueprint(cart_bp, url_prefix='/api/cart')
        print("STEP 19: Registering Partner Blueprint")
        app.register_blueprint(partner_bp, url_prefix='/api/partner')
        print("STEP 20: Registering Inventory Blueprint")
        app.register_blueprint(inventory_bp, url_prefix='/api/inventory')
        print("STEP 21: Registering Admin Blueprint")
        app.register_blueprint(admin_bp, url_prefix='/api/admin')

        return app
    
    except Exception as e:
        print("ERROR OCCURRED:")
        traceback.print_exc()
        raise e