"""
Application configuration — reads from environment variables.
Copy .env.example to .env and fill in your values.
"""

import os
from dotenv import load_dotenv

# Load backend/.env (works whether you run from repo root or from backend/)
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), ".env"))


class Config:
    # ── Supabase ──────────────────────────────────────────────────────────────
    SUPABASE_URL: str = os.environ.get("SUPABASE_URL", "")

    # Prefer the service-role key; fall back to the anon key so the server
    # still starts during local development before the secret is configured.
    SUPABASE_SERVICE_ROLE_KEY: str = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    SUPABASE_ANON_KEY: str = os.environ.get("SUPABASE_ANON_KEY", "")

    @classmethod
    def get_supabase_key(cls) -> str:
        """Return the best available Supabase key."""
        return cls.SUPABASE_SERVICE_ROLE_KEY or cls.SUPABASE_ANON_KEY

    # Alias used by db.py
    SUPABASE_KEY: str = property(lambda self: self.get_supabase_key())  # type: ignore[assignment]

    # JWT secret used to verify tokens from the frontend
    SUPABASE_JWT_SECRET: str = os.environ.get("SUPABASE_JWT_SECRET", "")

    # ── CORS ──────────────────────────────────────────────────────────────────
    _cors_raw: str = os.environ.get("CORS_ORIGINS", "http://localhost:5173")
    CORS_ORIGINS: list[str] = [o.strip() for o in _cors_raw.split(",")]

    # ── Flask ─────────────────────────────────────────────────────────────────
    SECRET_KEY: str = os.environ.get("FLASK_SECRET_KEY", "change-me-in-production")
    DEBUG: bool = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
