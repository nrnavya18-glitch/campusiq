"""
/api/resources  — CRUD for bookable resources (classrooms, labs, etc.)

Public endpoints (no auth required):
  GET  /api/resources          list all resources (filterable)
  GET  /api/resources/<id>     get a single resource

Auth-required endpoints:
  POST   /api/resources        create  (admin only)
  PATCH  /api/resources/<id>   update  (admin only)
  DELETE /api/resources/<id>   delete  (admin only)
"""

from flask import Blueprint, request, jsonify, g
from db import get_db
from auth_middleware import require_auth, require_admin

resources_bp = Blueprint("resources", __name__)

VALID_TYPES = {"classroom", "lab", "seminar_hall", "equipment"}
VALID_STATUSES = {"available", "booked", "maintenance"}


# ── List ──────────────────────────────────────────────────────────────────────

@resources_bp.get("/")
def list_resources():
    """
    Query params:
      type     – filter by resource_type
      status   – filter by resource_status
      capacity – minimum capacity (integer)
    """
    db = get_db()
    query = db.table("resources").select("*")

    rtype = request.args.get("type")
    if rtype:
        if rtype not in VALID_TYPES:
            return jsonify({"error": f"Invalid type '{rtype}'"}), 400
        query = query.eq("type", rtype)

    status = request.args.get("status")
    if status:
        if status not in VALID_STATUSES:
            return jsonify({"error": f"Invalid status '{status}'"}), 400
        query = query.eq("status", status)

    capacity = request.args.get("capacity")
    if capacity:
        try:
            query = query.gte("capacity", int(capacity))
        except ValueError:
            return jsonify({"error": "capacity must be an integer"}), 400

    result = query.order("name").execute()
    return jsonify(result.data)


# ── Single resource ───────────────────────────────────────────────────────────

@resources_bp.get("/<resource_id>")
def get_resource(resource_id: str):
    db = get_db()
    result = db.table("resources").select("*").eq("id", resource_id).maybe_single().execute()
    if not result.data:
        return jsonify({"error": "Resource not found"}), 404
    return jsonify(result.data)


# ── Create ────────────────────────────────────────────────────────────────────

@resources_bp.post("/")
@require_admin
def create_resource():
    body = request.get_json(silent=True) or {}

    required = {"name", "type"}
    missing = required - body.keys()
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    if body["type"] not in VALID_TYPES:
        return jsonify({"error": f"Invalid type '{body['type']}'"}), 400

    payload = {
        "name": body["name"],
        "type": body["type"],
        "description": body.get("description"),
        "location": body.get("location"),
        "capacity": int(body.get("capacity", 1)),
        "amenities": body.get("amenities", []),
        "image_url": body.get("image_url"),
        "status": body.get("status", "available"),
    }

    result = db_create("resources", payload)
    return jsonify(result.data[0]), 201


# ── Update ────────────────────────────────────────────────────────────────────

@resources_bp.patch("/<resource_id>")
@require_admin
def update_resource(resource_id: str):
    db = get_db()
    body = request.get_json(silent=True) or {}

    # Validate enum fields if provided
    if "type" in body and body["type"] not in VALID_TYPES:
        return jsonify({"error": f"Invalid type '{body['type']}'"}), 400
    if "status" in body and body["status"] not in VALID_STATUSES:
        return jsonify({"error": f"Invalid status '{body['status']}'"}), 400

    allowed = {"name", "type", "description", "location", "capacity", "amenities", "image_url", "status"}
    update_data = {k: v for k, v in body.items() if k in allowed}

    if not update_data:
        return jsonify({"error": "No valid fields to update"}), 400

    result = db.table("resources").update(update_data).eq("id", resource_id).execute()
    if not result.data:
        return jsonify({"error": "Resource not found"}), 404
    return jsonify(result.data[0])


# ── Delete ────────────────────────────────────────────────────────────────────

@resources_bp.delete("/<resource_id>")
@require_admin
def delete_resource(resource_id: str):
    db = get_db()
    result = db.table("resources").delete().eq("id", resource_id).execute()
    if not result.data:
        return jsonify({"error": "Resource not found"}), 404
    return jsonify({"message": "Resource deleted"}), 200


# ── Helper ────────────────────────────────────────────────────────────────────

def db_create(table: str, payload: dict):
    return get_db().table(table).insert(payload).execute()
