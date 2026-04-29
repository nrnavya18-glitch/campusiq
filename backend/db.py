"""
Supabase client — singleton per (url, key) pair.

Uses the service-role key so the backend can bypass Row Level Security
and perform admin operations safely.  Falls back to the anon key during
local development when the service-role key has not been configured yet.
"""

import os
import logging
from functools import lru_cache

from supabase import create_client, Client

logger = logging.getLogger(__name__)


@lru_cache(maxsize=4)
def _build_client(url: str, key: str) -> Client:
    if not url:
        raise RuntimeError("SUPABASE_URL is not set. Check backend/.env")
    if not key:
        raise RuntimeError(
            "No Supabase key found. Set SUPABASE_SERVICE_ROLE_KEY "
            "(or SUPABASE_ANON_KEY) in backend/.env"
        )
    client = create_client(url, key)
    logger.info("Supabase client initialised for project: %s", url)
    return client


def get_db() -> Client:
    """
    Return the Supabase client for the current request context.

    Reads config from the Flask app when inside a request, otherwise
    falls back to environment variables directly (useful for CLI scripts).
    """
    try:
        from flask import current_app
        url = current_app.config["SUPABASE_URL"]
        key = (
            current_app.config.get("SUPABASE_SERVICE_ROLE_KEY")
            or current_app.config.get("SUPABASE_ANON_KEY")
            or ""
        )
    except RuntimeError:
        # Outside Flask application context (e.g. a standalone script)
        url = os.environ.get("SUPABASE_URL", "")
        key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_ANON_KEY", "")

    return _build_client(url, key)


def ping() -> dict:
    """
    Verify the Supabase connection by fetching one row from 'resources'.
    Returns a dict with 'ok' (bool) and 'message' (str).
    """
    try:
        db = get_db()
        db.table("resources").select("id").limit(1).execute()
        return {"ok": True, "message": "Supabase connection successful"}
    except Exception as exc:
        logger.error("Supabase ping failed: %s", exc)
        return {"ok": False, "message": str(exc)}
