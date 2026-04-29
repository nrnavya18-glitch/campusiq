# CampusIQ — New Features

Three major features added to make CampusIQ stand out from other booking systems.

---

## 1. 🎫 QR Code Check-in

**What it does:**
- Every approved booking gets a unique QR code
- User scans it at the room to mark attendance
- Check-in window: 15 minutes before start time → end time
- Tracks no-shows and actual usage

**How it works:**
1. Book a resource → get a QR code on the confirmation screen
2. Admin approves the booking
3. User goes to the room and scans the QR code
4. System marks `checked_in_at` timestamp
5. Admin can see who actually showed up vs who didn't

**Routes:**
- `/checkin/:token` — QR code check-in page
- QR code displayed on booking confirmation after submission

**Database:**
- `bookings.check_in_token` (UUID, unique) — token embedded in QR
- `bookings.checked_in_at` (TIMESTAMPTZ, nullable) — when user checked in

**Why it's unique:**
Bridges digital and physical — no other student project has this. Shows real-world thinking about resource accountability.

---

## 2. 📺 Real-time Room Board

**What it does:**
- Live dashboard showing every room's current status
- Updates automatically via Supabase Realtime
- Shows what's happening now, what's next, and what's free
- Designed to be displayed on a TV/screen outside rooms

**How it works:**
1. Subscribes to `bookings` table changes via Supabase Realtime
2. Computes room status every 30 seconds:
   - **Occupied** — booking is active right now
   - **Starting Soon** — next booking within 15 minutes
   - **Free** — no bookings
   - **Maintenance** — room unavailable
3. Auto-refreshes without page reload

**Routes:**
- `/board` — public room availability board

**Why it's unique:**
Visually impressive, immediately useful. Can be deployed on a Raspberry Pi + screen outside each room. Shows you understand real-time systems.

---

## 3. 📋 Waitlist + Auto-notify

**What it does:**
- When a slot is taken, users can join a waitlist
- If the booking gets cancelled/rejected, the first person in line is auto-booked
- Position tracking (#1, #2, #3 in queue)
- Automatic promotion — no manual admin work

**How it works:**
1. User tries to book a slot → conflict detected
2. "Join Waitlist" button appears
3. User joins → gets a position number
4. When the conflicting booking is cancelled:
   - Trigger function `promote_waitlist()` runs
   - Creates a new `pending` booking for the first waitlist entry
   - Removes them from the waitlist
5. User gets auto-booked without doing anything

**Routes:**
- `/waitlist` — user's waitlist entries
- Waitlist join button appears on `/book/:resourceId` when conflicts exist

**Database:**
- `waitlist` table with columns:
  - `resource_id`, `user_id`, `start_time`, `end_time`
  - `position` (auto-assigned via trigger)
  - `notified_at` (when they were promoted)
- Trigger `trg_promote_waitlist` on `bookings` UPDATE
- Trigger `trg_waitlist_position` on `waitlist` INSERT

**Why it's unique:**
Solves a real pain point. Shows system maturity — you're thinking about edge cases and user experience beyond the happy path.

---

## Installation

**1. Run the migration:**

Open [Supabase SQL Editor](https://supabase.com/dashboard/project/bcselovpyexazzxfcjpq/sql/new) and paste:

```sql
-- Copy the entire content of supabase/migrations/20260429_features_qr_board_waitlist.sql
```

**2. Install dependencies:**

```bash
npm install qrcode.react --legacy-peer-deps
```

**3. Start the app:**

```bash
npm run dev
```

---

## Usage

### QR Check-in
1. Book a resource
2. After submission, you'll see a QR code
3. Once admin approves, scan the QR at the room
4. System marks you as checked in

### Room Board
1. Visit `/board`
2. See live status of all rooms
3. Leave it open — auto-updates every 30 seconds

### Waitlist
1. Try to book a slot that's taken
2. Click "Join Waitlist for this slot"
3. Visit `/waitlist` to see your position
4. When the booking is cancelled, you're auto-booked

---

## Technical Highlights

**Real-time subscriptions:**
```ts
supabase
  .channel("board-bookings")
  .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, handler)
  .subscribe();
```

**QR code generation:**
```tsx
<QRCodeSVG value={checkInUrl} size={180} level="M" />
```

**Auto-promotion trigger:**
```sql
CREATE TRIGGER trg_promote_waitlist
  AFTER UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.promote_waitlist();
```

---

## What makes these features stand out

| Feature | Why it's different |
|---------|-------------------|
| QR Check-in | Physical-digital bridge — tracks actual usage, not just bookings |
| Room Board | Real-time, TV-ready, auto-updating — looks professional |
| Waitlist | Fully automated promotion — no admin intervention needed |

Most student projects stop at CRUD. These features show you're thinking about:
- **Real-world deployment** (QR codes at physical locations)
- **User experience** (waitlist solves frustration)
- **System automation** (triggers handle promotion)
- **Real-time systems** (Supabase subscriptions)

---

## Demo Flow

**For interviews/presentations:**

1. **Show the booking conflict** → "Join Waitlist" appears
2. **Join the waitlist** → show position #1
3. **Cancel the conflicting booking** (as admin)
4. **Refresh waitlist page** → entry is gone, check My Bookings → auto-booked!
5. **Show the Room Board** → live status updates
6. **Show the QR code** → scan it (use phone camera) → check-in confirmed

This 2-minute flow demonstrates all 3 features and shows real automation.
