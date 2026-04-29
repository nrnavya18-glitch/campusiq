"""
/api/admin  — admin-only operations

  GET   /api/admin/analytics          dashboard stats
  GET   /api/admin/users              list users with roles
  PATCH /api/admin/users/<user_id>/role   assign / change role
"""

from flask import Blueprint, jsonify, request
from db import get_db
from auth_middleware import require_admin

admin_bp = Blueprint("admin", __name__)

VALID_ROLES = {"admin", "user"}


# ── Analytics ─────────────────────────────────────────────────────────────────

@admin_bp.get("/analytics")
@require_admin
def analytics():
    """
    Returns aggregated stats used by the admin analytics page:
      - total resources by type
      - booking counts by status
      - bookings per resource (top 10)
      - daily booking trend (last 30 days)
    """
    db = get_db()

    # Total resources
    resources_result = db.table("resources").select("type").execute()
    resources_by_type: dict[str, int] = {}
    for row in resources_result.data:
        resources_by_type[row["type"]] = resources_by_type.get(row["type"], 0) + 1

    # Booking counts by status
    bookings_result = db.table("bookings").select("status").execute()
    bookings_by_status: dict[str, int] = {}
    for row in bookings_result.data:
        bookings_by_status[row["status"]] = bookings_by_status.get(row["status"], 0) + 1

    # Bookings per resource (top 10)
    top_resources_result = (
        db.table("bookings")
        .select("resource_id, resources(name)")
        .execute()
    )
    resource_counts: dict[str, dict] = {}
    for row in top_resources_result.data:
        rid = row["resource_id"]
        if rid not in resource_counts:
            resource_counts[rid] = {
                "resource_id": rid,
                "name": (row.get("resources") or {}).get("name", rid),
                "count": 0,
            }
        resource_counts[rid]["count"] += 1

    top_resources = sorted(resource_counts.values(), key=lambda x: x["count"], reverse=True)[:10]

    # Daily trend — last 30 days (uses Supabase RPC or raw aggregation)
    daily_result = (
        db.rpc(
            "get_daily_booking_counts",
            {"days_back": 30},
        ).execute()
        if False  # Replace with True if you add the RPC function in Supabase
        else None
    )

    return jsonify(
        {
            "resources_by_type": resources_by_type,
            "bookings_by_status": bookings_by_status,
            "top_resources": top_resources,
            "total_resources": len(resources_result.data),
            "total_bookings": len(bookings_result.data),
        }
    )


# ── User management ───────────────────────────────────────────────────────────

@admin_bp.get("/users")
@require_admin
def list_users():
    """Return all profiles joined with their roles."""
    db = get_db()
    profiles = db.table("profiles").select("*").order("full_name").execute()
    roles = db.table("user_roles").select("user_id, role").execute()

    role_map = {r["user_id"]: r["role"] for r in roles.data}
    for profile in profiles.data:
        profile["role"] = role_map.get(profile["user_id"], "user")

    return jsonify(profiles.data)


@admin_bp.patch("/users/<user_id>/role")
@require_admin
def set_user_role(user_id: str):
    db = get_db()
    body = request.get_json(silent=True) or {}
    role = body.get("role")

    if role not in VALID_ROLES:
        return jsonify({"error": f"role must be one of: {', '.join(VALID_ROLES)}"}), 400

    # Upsert the role row
    existing = (
        db.table("user_roles")
        .select("id")
        .eq("user_id", user_id)
        .maybe_single()
        .execute()
    )

    if existing.data:
        result = (
            db.table("user_roles")
            .update({"role": role})
            .eq("user_id", user_id)
            .execute()
        )
    else:
        result = (
            db.table("user_roles")
            .insert({"user_id": user_id, "role": role})
            .execute()
        )

    return jsonify(result.data[0])
