"""
Pushes migration SQL files to Supabase using the Management API.
Uses the personal access token (sb_secret_...) which works with the Management API.
"""

import os
import sys
import glob
import httpx

sys.path.insert(0, os.path.dirname(__file__))
from dotenv import load_dotenv

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), ".env"))

PROJECT_REF = "bcselovpyexazzxfcjpq"

# Personal access token — set SUPABASE_PERSONAL_ACCESS_TOKEN in backend/.env
# Get it from: https://supabase.com/dashboard/account/tokens
PERSONAL_ACCESS_TOKEN = os.environ.get("SUPABASE_PERSONAL_ACCESS_TOKEN", "")

# Migration files in chronological order
migration_dir = os.path.normpath(
    os.path.join(os.path.dirname(__file__), "..", "supabase", "migrations")
)
migration_files = sorted(glob.glob(os.path.join(migration_dir, "*.sql")))

if not migration_files:
    print(f"No .sql files found in {migration_dir}")
    sys.exit(1)

print(f"\nFound {len(migration_files)} migration file(s) in supabase/migrations/\n")

# Supabase Management API endpoint for running SQL
MGMT_URL = f"https://api.supabase.com/v1/projects/{PROJECT_REF}/database/query"

headers = {
    "Authorization": f"Bearer {PERSONAL_ACCESS_TOKEN}",
    "Content-Type": "application/json",
}

all_ok = True

for filepath in migration_files:
    filename = os.path.basename(filepath)
    print(f"Applying: {filename}")

    with open(filepath, "r", encoding="utf-8") as f:
        sql = f.read().strip()

    try:
        response = httpx.post(
            MGMT_URL,
            headers=headers,
            json={"query": sql},
            timeout=60,
        )

        if response.status_code in (200, 201):
            print(f"  OK\n")
        else:
            print(f"  FAILED — HTTP {response.status_code}: {response.text[:400]}\n")
            all_ok = False

    except httpx.RequestError as exc:
        print(f"  ERROR: {exc}\n")
        all_ok = False

if all_ok:
    print("=" * 60)
    print("  All migrations applied!")
    print(f"  Check your tables: https://supabase.com/dashboard/project/{PROJECT_REF}/editor")
    print("=" * 60)
else:
    print("=" * 60)
    print("  Some migrations failed — see errors above.")
    print(f"  Manual option: https://supabase.com/dashboard/project/{PROJECT_REF}/sql/new")
    print("=" * 60)
    sys.exit(1)
