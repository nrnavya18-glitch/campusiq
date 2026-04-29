"""
JWT authentication middleware.

Validates the Supabase-issued JWT that the frontend sends in the
Authorization: Bearer <token> header.  Attaches the decoded payload
to flask.g.user so route handlers can read the caller's user_id and role.
"""

import functools
import jwt
from flask import request, jsonify, g, current_app


def _decode_token(token: str) -> dict:
    secret = current_app.config["SUPABASE_JWT_SECRET"]
    return jwt.decode(
        token,
        secret,
        algorithms=["HS256"],
        options={"verify_aud": False},  # Supabase tokens have no audience claim
    )


def require_auth(f):
    """Decorator: rejects requests without a valid JWT."""

    @functools.wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return jsonify({"error": "Missing or invalid Authorization header"}), 401

        token = auth_header.split(" ", 1)[1]
        try:
            g.user = _decode_token(token)
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Token expired"}), 401
        except jwt.InvalidTokenError as exc:
            return jsonify({"error": f"Invalid token: {exc}"}), 401

        return f(*args, **kwargs)

    return decorated


def require_admin(f):
    """Decorator: requires auth AND the caller to have the 'admin' app_role."""

    @functools.wraps(f)
    @require_auth
    def decorated(*args, **kwargs):
        from db import get_db

        user_id = g.user.get("sub")
        db = get_db()
        result = (
            db.table("user_roles")
            .select("role")
            .eq("user_id", user_id)
            .eq("role", "admin")
            .maybe_single()
            .execute()
        )
        if not result.data:
            return jsonify({"error": "Admin access required"}), 403

        return f(*args, **kwargs)

    return decorated
