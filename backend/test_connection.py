"""
Quick connectivity test — run with:
  backend/.venv/Scripts/python backend/test_connection.py
"""

import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from config import Config
from supabase import create_client

url = Config.SUPABASE_URL
key = Config.get_supabase_key()
key_type = "service-role" if Config.SUPABASE_SERVICE_ROLE_KEY else "anon"

print(f"Supabase URL : {url}")
print(f"Key type     : {key_type}")
print()

try:
    client = create_client(url, key)

    # Test 1: resources table
    res = client.table("resources").select("id, name, type").limit(5).execute()
    print(f"[OK] resources table — {len(res.data)} row(s) returned")
    for r in res.data:
        print(f"     {r['id'][:8]}...  {r['name']}  ({r['type']})")

    # Test 2: bookings table
    bk = client.table("bookings").select("id, status").limit(3).execute()
    print(f"[OK] bookings table  — {len(bk.data)} row(s) returned")

    # Test 3: profiles table
    pr = client.table("profiles").select("id, email").limit(3).execute()
    print(f"[OK] profiles table  — {len(pr.data)} row(s) returned")

    print()
    print("Supabase connection is working correctly.")

except Exception as exc:
    print(f"[FAIL] {exc}")
    print()
    if not Config.SUPABASE_SERVICE_ROLE_KEY:
        print("Tip: Set SUPABASE_SERVICE_ROLE_KEY in backend/.env for full access.")
    sys.exit(1)
