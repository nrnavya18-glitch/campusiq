"""
/api/auth  — thin auth helpers (sign-up / sign-in delegated to Supabase Auth)

  POST /api/auth/register   create account + profile row
  POST /api/auth/login      exchange credentials for a JWT
  POST /api/auth/logout     invalidate the session server-side
  GET  /api/auth/me         return the caller's decoded token claims
"""

from flask import Blueprint, request, jsonify, g
from db import get_db
from auth_middleware import require_auth

auth_bp = Blueprint("auth", __name__)


@auth_bp.post("/register")
def register():
    """
    Create a new Supabase Auth user and a matching profile row.
    Body: { email, password, full_name?, department? }
    """
    body = request.get_json(silent=True) or {}
    required = {"email", "password"}
    missing = required - body.keys()
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    db = get_db()

    # Create the auth user via Supabase Admin API
    try:
        auth_response = db.auth.admin.create_user(
            {
                "email": body["email"],
                "password": body["password"],
                "email_confirm": True,  # skip email verification for simplicity
            }
        )
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400

    user = auth_response.user
    if not user:
        return jsonify({"error": "Failed to create user"}), 500

    # Insert profile row
    db.table("profiles").insert(
        {
            "user_id": user.id,
            "email": body["email"],
            "full_name": body.get("full_name"),
            "department": body.get("department"),
        }
    ).execute()

    # Assign default 'user' role
    db.table("user_roles").insert({"user_id": user.id, "role": "user"}).execute()

    return jsonify({"message": "User created", "user_id": user.id}), 201


@auth_bp.post("/login")
def login():
    """
    Sign in with email + password.
    Returns the Supabase session (access_token, refresh_token, expires_at).
    """
    body = request.get_json(silent=True) or {}
    required = {"email", "password"}
    missing = required - body.keys()
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    db = get_db()
    try:
        session_response = db.auth.sign_in_with_password(
            {"email": body["email"], "password": body["password"]}
        )
    except Exception as exc:
        return jsonify({"error": str(exc)}), 401

    session = session_response.session
    return jsonify(
        {
            "access_token": session.access_token,
            "refresh_token": session.refresh_token,
            "expires_at": session.expires_at,
            "user": {
                "id": session_response.user.id,
                "email": session_response.user.email,
            },
        }
    )


@auth_bp.post("/logout")
@require_auth
def logout():
    """Invalidate the caller's current session."""
    db = get_db()
    try:
        db.auth.sign_out()
    except Exception:
        pass  # best-effort
    return jsonify({"message": "Logged out"})


@auth_bp.get("/me")
@require_auth
def me():
    """Return the decoded JWT claims for the current user."""
    return jsonify(g.user)
