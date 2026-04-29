-- ── Feature: QR Check-in ─────────────────────────────────────────────────────
-- Add check-in tracking columns to bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS check_in_token UUID DEFAULT gen_random_uuid() NOT NULL;

-- Unique index so tokens can be looked up fast
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_check_in_token
  ON public.bookings(check_in_token);

-- ── Feature: Waitlist ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.waitlist (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id  UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name    TEXT,
  user_email   TEXT,
  start_time   TIMESTAMPTZ NOT NULL,
  end_time     TIMESTAMPTZ NOT NULL,
  purpose      TEXT NOT NULL,
  attendees    INTEGER NOT NULL DEFAULT 1,
  notes        TEXT,
  position     INTEGER NOT NULL DEFAULT 1,
  notified_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(resource_id, user_id, start_time)
);
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

-- RLS: users see own entries, admins see all
CREATE POLICY "Users see own waitlist entries"
  ON public.waitlist FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can join waitlist"
  ON public.waitlist FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can leave waitlist"
  ON public.waitlist FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- Auto-assign position on insert
CREATE OR REPLACE FUNCTION public.assign_waitlist_position()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
DECLARE next_pos INTEGER;
BEGIN
  SELECT COALESCE(MAX(position), 0) + 1
    INTO next_pos
    FROM public.waitlist
   WHERE resource_id = NEW.resource_id
     AND start_time  = NEW.start_time;
  NEW.position := next_pos;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_waitlist_position
  BEFORE INSERT ON public.waitlist
  FOR EACH ROW EXECUTE FUNCTION public.assign_waitlist_position();

-- When a booking is cancelled/rejected, promote the first waitlist entry
CREATE OR REPLACE FUNCTION public.promote_waitlist()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  next_entry public.waitlist%ROWTYPE;
BEGIN
  -- Only act when status changes TO cancelled or rejected
  IF (NEW.status IN ('cancelled','rejected') AND OLD.status NOT IN ('cancelled','rejected')) THEN
    SELECT * INTO next_entry
      FROM public.waitlist
     WHERE resource_id = NEW.resource_id
       AND start_time  = NEW.start_time
       AND end_time    = NEW.end_time
     ORDER BY position ASC
     LIMIT 1;

    IF FOUND THEN
      -- Create a new booking for the waitlisted user
      INSERT INTO public.bookings
        (resource_id, user_id, user_name, user_email, purpose,
         start_time, end_time, attendees, notes, status)
      VALUES
        (next_entry.resource_id, next_entry.user_id, next_entry.user_name,
         next_entry.user_email, next_entry.purpose,
         next_entry.start_time, next_entry.end_time,
         next_entry.attendees, next_entry.notes, 'pending');

      -- Mark as notified and remove from waitlist
      UPDATE public.waitlist SET notified_at = now()
       WHERE id = next_entry.id;

      DELETE FROM public.waitlist WHERE id = next_entry.id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_promote_waitlist
  AFTER UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.promote_waitlist();
