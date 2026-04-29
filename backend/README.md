# Resource Booking — Flask Backend

Python/Flask REST API that connects to the same Supabase database as the frontend.

## Setup

```bash
cd backend

# Create and activate a virtual environment
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env — add your SUPABASE_SERVICE_ROLE_KEY and SUPABASE_JWT_SECRET
```

> **Where to find the keys**
> - `SUPABASE_SERVICE_ROLE_KEY` → Supabase Dashboard › Settings › API › service_role
> - `SUPABASE_JWT_SECRET` → Supabase Dashboard › Settings › API › JWT Settings

## Run

```bash
python app.py
# Server starts on http://localhost:5000
```

## API Reference

### Health
| Method | Path | Auth |
|--------|------|------|
| GET | `/api/health` | — |

### Auth
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | — | Create account |
| POST | `/api/auth/login` | — | Sign in, returns JWT |
| POST | `/api/auth/logout` | Bearer | Invalidate session |
| GET | `/api/auth/me` | Bearer | Decoded token claims |

### Resources
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/resources/` | — | List (filter: type, status, capacity) |
| GET | `/api/resources/<id>` | — | Get one |
| POST | `/api/resources/` | Admin | Create |
| PATCH | `/api/resources/<id>` | Admin | Update |
| DELETE | `/api/resources/<id>` | Admin | Delete |

### Bookings
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/bookings/` | Bearer | List own (admin: add `?all=true`) |
| GET | `/api/bookings/<id>` | Bearer | Get one |
| POST | `/api/bookings/` | Bearer | Create (conflict-checked) |
| PATCH | `/api/bookings/<id>` | Bearer | Update own pending booking |
| DELETE | `/api/bookings/<id>` | Bearer | Cancel |
| PATCH | `/api/bookings/<id>/status` | Admin | Approve / reject |

### Profiles
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/profiles/me` | Bearer | Own profile |
| PATCH | `/api/profiles/me` | Bearer | Update own profile |
| GET | `/api/profiles/` | Admin | List all profiles |
| GET | `/api/profiles/<user_id>` | Admin | Get any profile |

### Admin
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/admin/analytics` | Admin | Dashboard stats |
| GET | `/api/admin/users` | Admin | Users + roles |
| PATCH | `/api/admin/users/<user_id>/role` | Admin | Assign role |

## Authentication

All protected endpoints expect:
```
Authorization: Bearer <supabase_access_token>
```

The token is the `access_token` returned by `/api/auth/login` (or directly from the Supabase JS client on the frontend).
