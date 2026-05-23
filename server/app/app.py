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
        print("STEP 6: Registering Blueprints")
        from app.api.auth_routes import auth_bp
        from app.api.user_routes import user_bp
        from app.api.store_routes import store_bp
        from app.api.item_routes import item_bp
        from app.api.cart_routes import cart_bp
        from app.api.partner_routes import partner_bp
        from app.api.inventory_routes import inventory_bp
        from app.api.admin_routes import admin_bp
        print("STEP 7: Registering Auth Blueprint")
        app.register_blueprint(auth_bp, url_prefix='/api/auth')
        print("STEP 8: Registering Other Blueprints")
        app.register_blueprint(user_bp, url_prefix='/api/user')
        print("STEP 9: Registering Store Blueprint")
        app.register_blueprint(store_bp, url_prefix='/api/store')
        print("STEP 10: Registering Item Blueprint")
        app.register_blueprint(item_bp, url_prefix='/api/item')
        print("STEP 11: Registering Cart Blueprint")
        app.register_blueprint(cart_bp, url_prefix='/api/cart')
        print("STEP 12: Registering Partner Blueprint")
        app.register_blueprint(partner_bp, url_prefix='/api/partner')
        print("STEP 13: Registering Inventory Blueprint")
        app.register_blueprint(inventory_bp, url_prefix='/api/inventory')
        print("STEP 14: Registering Admin Blueprint")
        app.register_blueprint(admin_bp, url_prefix='/api/admin')

        return app
    
    except Exception as e:
        print("ERROR OCCURRED:")
        traceback.print_exc()
        raise e