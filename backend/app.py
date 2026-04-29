"""
Flask backend for the Resource Booking application.
Connects to the same Supabase PostgreSQL database used by the frontend.
"""

import logging
from flask import Flask, jsonify
from flask_cors import CORS

from config import Config
from routes.resources import resources_bp
from routes.bookings import bookings_bp
from routes.profiles import profiles_bp
from routes.admin import admin_bp
from routes.auth import auth_bp

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s — %(message)s",
)
logger = logging.getLogger(__name__)


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Resolve the property so Flask's config dict holds the actual string value
    app.config["SUPABASE_KEY"] = config_class.get_supabase_key()

    # Allow requests from the Vite dev server and production frontend
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    # Register blueprints
    app.register_blueprint(resources_bp, url_prefix="/api/resources")
    app.register_blueprint(bookings_bp, url_prefix="/api/bookings")
    app.register_blueprint(profiles_bp, url_prefix="/api/profiles")
    app.register_blueprint(admin_bp, url_prefix="/api/admin")
    app.register_blueprint(auth_bp, url_prefix="/api/auth")

    # ── Health / connection check ─────────────────────────────────────────────
    @app.get("/api/health")
    def health():
        """Returns server status and a live Supabase connectivity check."""
        from db import ping
        result = ping()
        status_code = 200 if result["ok"] else 503
        return jsonify({
            "server": "ok",
            "supabase": result["message"],
            "connected": result["ok"],
        }), status_code

    # ── Startup connection test ───────────────────────────────────────────────
    with app.app_context():
        from db import ping
        result = ping()
        if result["ok"]:
            logger.info("✓ %s", result["message"])
        else:
            logger.warning("✗ Supabase connection failed: %s", result["message"])
            logger.warning(
                "  → Set SUPABASE_SERVICE_ROLE_KEY and SUPABASE_JWT_SECRET in backend/.env"
            )

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(debug=app.config["DEBUG"], port=5000)
