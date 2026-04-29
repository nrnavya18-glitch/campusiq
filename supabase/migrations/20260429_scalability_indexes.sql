-- Scalability indexes — run once in Supabase SQL Editor
-- These speed up the most common queries in the app

CREATE INDEX IF NOT EXISTS idx_bookings_status
  ON public.bookings(status);

CREATE INDEX IF NOT EXISTS idx_bookings_created_at
  ON public.bookings(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_end_time
  ON public.bookings(end_time);

CREATE INDEX IF NOT EXISTS idx_waitlist_resource_position
  ON public.waitlist(resource_id, position);

CREATE INDEX IF NOT EXISTS idx_profiles_user_id
  ON public.profiles(user_id);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id
  ON public.user_roles(user_id);
