"""
/api/bookings  — booking lifecycle management

Auth-required endpoints:
  GET    /api/bookings                  list bookings (own, or all for admin)
  GET    /api/bookings/<id>             get a single booking
  POST   /api/bookings                  create a booking
  PATCH  /api/bookings/<id>             update own pending booking
  DELETE /api/bookings/<id>             cancel own booking

Admin-only endpoints:
  PATCH  /api/bookings/<id>/status      approve / reject a booking
"""

from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, g
from db import get_db
from auth_middleware import require_auth, require_admin

bookings_bp = Blueprint("bookings", __name__)

VALID_STATUSES = {"pending", "approved", "rejected", "cancelled"}


# ── List ──────────────────────────────────────────────────────────────────────

@bookings_bp.get("/")
@require_auth
def list_bookings():
    """
    Regular users see only their own bookings.
    Admins can pass ?all=true to see every booking.

    Query params:
      all         – (admin only) return all bookings
      resource_id – filter by resource
      status      – filter by booking status
    """
    db = get_db()
    user_id = g.user.get("sub")

    # Check if caller is admin
    is_admin = _is_admin(db, user_id)

    query = db.table("bookings").select("*, resources(name, type, location)")

    show_all = request.args.get("all", "false").lower() == "true"
    if not (is_admin and show_all):
        query = query.eq("user_id", user_id)

    resource_id = request.args.get("resource_id")
    if resource_id:
        query = query.eq("resource_id", resource_id)

    status = request.args.get("status")
    if status:
        if status not in VALID_STATUSES:
            return jsonify({"error": f"Invalid status '{status}'"}), 400
        query = query.eq("status", status)

    result = query.order("start_time", desc=True).execute()
    return jsonify(result.data)


# ── Single booking ────────────────────────────────────────────────────────────

@bookings_bp.get("/<booking_id>")
@require_auth
def get_booking(booking_id: str):
    db = get_db()
    user_id = g.user.get("sub")

    result = (
        db.table("bookings")
        .select("*, resources(name, type, location)")
        .eq("id", booking_id)
        .maybe_single()
        .execute()
    )
    if not result.data:
        return jsonify({"error": "Booking not found"}), 404

    booking = result.data
    if booking["user_id"] != user_id and not _is_admin(db, user_id):
        return jsonify({"error": "Forbidden"}), 403

    return jsonify(booking)


# ── Create ────────────────────────────────────────────────────────────────────

@bookings_bp.post("/")
@require_auth
def create_booking():
    db = get_db()
    user_id = g.user.get("sub")
    body = request.get_json(silent=True) or {}

    required = {"resource_id", "start_time", "end_time", "purpose"}
    missing = required - body.keys()
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    # Parse and validate times
    try:
        start = datetime.fromisoformat(body["start_time"])
        end = datetime.fromisoformat(body["end_time"])
    except ValueError:
        return jsonify({"error": "start_time and end_time must be ISO-8601 strings"}), 400

    if end <= start:
        return jsonify({"error": "end_time must be after start_time"}), 400

    if start < datetime.now(tz=timezone.utc).replace(tzinfo=None):
        return jsonify({"error": "Cannot book in the past"}), 400

    # Conflict check — overlapping approved/pending bookings for the same resource
    conflict = _check_conflict(db, body["resource_id"], body["start_time"], body["end_time"])
    if conflict:
        return jsonify({"error": "Time slot conflicts with an existing booking"}), 409

    # Fetch user profile for denormalised name/email
    profile = _get_profile(db, user_id)

    payload = {
        "resource_id": body["resource_id"],
        "user_id": user_id,
        "user_name": profile.get("full_name") if profile else None,
        "user_email": profile.get("email") if profile else None,
        "start_time": body["start_time"],
        "end_time": body["end_time"],
        "purpose": body["purpose"],
        "attendees": int(body.get("attendees", 1)),
        "notes": body.get("notes"),
        "status": "pending",
    }

    result = db.table("bookings").insert(payload).execute()
    return jsonify(result.data[0]), 201


# ── Update own booking ────────────────────────────────────────────────────────

@bookings_bp.patch("/<booking_id>")
@require_auth
def update_booking(booking_id: str):
    db = get_db()
    user_id = g.user.get("sub")

    existing = _get_booking_or_404(db, booking_id)
    if not existing:
        return jsonify({"error": "Booking not found"}), 404
    if existing["user_id"] != user_id:
        return jsonify({"error": "Forbidden"}), 403
    if existing["status"] != "pending":
        return jsonify({"error": "Only pending bookings can be edited"}), 400

    body = request.get_json(silent=True) or {}
    allowed = {"start_time", "end_time", "purpose", "attendees", "notes"}
    update_data = {k: v for k, v in body.items() if k in allowed}

    if not update_data:
        return jsonify({"error": "No valid fields to update"}), 400

    # Re-check conflict if times changed
    start = update_data.get("start_time", existing["start_time"])
    end = update_data.get("end_time", existing["end_time"])
    conflict = _check_conflict(db, existing["resource_id"], start, end, exclude_id=booking_id)
    if conflict:
        return jsonify({"error": "Time slot conflicts with an existing booking"}), 409

    result = db.table("bookings").update(update_data).eq("id", booking_id).execute()
    return jsonify(result.data[0])


# ── Cancel ────────────────────────────────────────────────────────────────────

@bookings_bp.delete("/<booking_id>")
@require_auth
def cancel_booking(booking_id: str):
    db = get_db()
    user_id = g.user.get("sub")

    existing = _get_booking_or_404(db, booking_id)
    if not existing:
        return jsonify({"error": "Booking not found"}), 404

    is_admin = _is_admin(db, user_id)
    if existing["user_id"] != user_id and not is_admin:
        return jsonify({"error": "Forbidden"}), 403

    result = db.table("bookings").update({"status": "cancelled"}).eq("id", booking_id).execute()
    return jsonify(result.data[0])


# ── Admin: approve / reject ───────────────────────────────────────────────────

@bookings_bp.patch("/<booking_id>/status")
@require_admin
def update_booking_status(booking_id: str):
    db = get_db()
    body = request.get_json(silent=True) or {}

    new_status = body.get("status")
    if new_status not in {"approved", "rejected"}:
        return jsonify({"error": "status must be 'approved' or 'rejected'"}), 400

    existing = _get_booking_or_404(db, booking_id)
    if not existing:
        return jsonify({"error": "Booking not found"}), 404
    if existing["status"] != "pending":
        return jsonify({"error": "Only pending bookings can be approved/rejected"}), 400

    result = db.table("bookings").update({"status": new_status}).eq("id", booking_id).execute()
    return jsonify(result.data[0])


# ── Helpers ───────────────────────────────────────────────────────────────────

def _is_admin(db, user_id: str) -> bool:
    result = (
        db.table("user_roles")
        .select("role")
        .eq("user_id", user_id)
        .eq("role", "admin")
        .maybe_single()
        .execute()
    )
    return bool(result.data)


def _get_booking_or_404(db, booking_id: str):
    result = db.table("bookings").select("*").eq("id", booking_id).maybe_single().execute()
    return result.data


def _get_profile(db, user_id: str):
    result = db.table("profiles").select("full_name, email").eq("user_id", user_id).maybe_single().execute()
    return result.data


def _check_conflict(db, resource_id: str, start: str, end: str, exclude_id: str | None = None):
    """Return True if there is an overlapping pending/approved booking."""
    query = (
        db.table("bookings")
        .select("id")
        .eq("resource_id", resource_id)
        .in_("status", ["pending", "approved"])
        .lt("start_time", end)
        .gt("end_time", start)
    )
    if exclude_id:
        query = query.neq("id", exclude_id)

    result = query.execute()
    return bool(result.data)
