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
        app = Flask(__name__)

        app.config.from_object(Config)

        init_db(app)

        CORS(
            app,
            supports_credentials=True,
            resources={r"/api/*": {"origins": [os.getenv("FRONTEND_URL", "http://localhost:5173"), "http://localhost:5173", "http://localhost:3000"]}},
        )

        jwt = JWTManager(app)
        from app.api.auth_routes import auth_bp
        from app.api.user_routes import user_bp
        from app.api.store_routes import store_bp
        from app.api.item_routes import item_bp
        from app.api.cart_routes import cart_bp
        from app.api.partner_routes import partner_bp
        from app.api.inventory_routes import inventory_bp
        from app.api.admin_routes import admin_bp

        from app.models.Store import Store
        from app.models.Partner import Partner
        from app.models.Cart import Cart
        from app.models.Item import Item
        from app.models.User import User
        from app.models.VerificationRequest import VerificationRequest
        
        Store._ensure_indexes()
        Partner._ensure_indexes()
        Cart._ensure_indexes()
        Item._ensure_indexes()
        User._ensure_indexes()
        VerificationRequest._ensure_indexes()

        app.register_blueprint(auth_bp, url_prefix='/api/auth')
        app.register_blueprint(user_bp, url_prefix='/api/user')
        app.register_blueprint(store_bp, url_prefix='/api/store')
        app.register_blueprint(item_bp, url_prefix='/api/item')
        app.register_blueprint(cart_bp, url_prefix='/api/cart')
        app.register_blueprint(partner_bp, url_prefix='/api/partner')
        app.register_blueprint(inventory_bp, url_prefix='/api/inventory')
        app.register_blueprint(admin_bp, url_prefix='/api/admin')

        return app
    
    except Exception as e:
        print("ERROR OCCURRED:")
        traceback.print_exc()
        raise e
