"""
/api/profiles  — user profile management

  GET   /api/profiles/me          get own profile
  PATCH /api/profiles/me          update own profile
  GET   /api/profiles/<user_id>   get any profile (admin only)
  GET   /api/profiles             list all profiles (admin only)
"""

from flask import Blueprint, request, jsonify, g
from db import get_db
from auth_middleware import require_auth, require_admin

profiles_bp = Blueprint("profiles", __name__)


@profiles_bp.get("/me")
@require_auth
def get_my_profile():
    db = get_db()
    user_id = g.user.get("sub")
    result = db.table("profiles").select("*").eq("user_id", user_id).maybe_single().execute()
    if not result.data:
        return jsonify({"error": "Profile not found"}), 404
    return jsonify(result.data)


@profiles_bp.patch("/me")
@require_auth
def update_my_profile():
    db = get_db()
    user_id = g.user.get("sub")
    body = request.get_json(silent=True) or {}

    allowed = {"full_name", "department"}
    update_data = {k: v for k, v in body.items() if k in allowed}

    if not update_data:
        return jsonify({"error": "No valid fields to update"}), 400

    result = db.table("profiles").update(update_data).eq("user_id", user_id).execute()
    if not result.data:
        return jsonify({"error": "Profile not found"}), 404
    return jsonify(result.data[0])


@profiles_bp.get("/")
@require_admin
def list_profiles():
    db = get_db()
    result = db.table("profiles").select("*").order("full_name").execute()
    return jsonify(result.data)


@profiles_bp.get("/<user_id>")
@require_admin
def get_profile(user_id: str):
    db = get_db()
    result = db.table("profiles").select("*").eq("user_id", user_id).maybe_single().execute()
    if not result.data:
        return jsonify({"error": "Profile not found"}), 404
    return jsonify(result.data)
