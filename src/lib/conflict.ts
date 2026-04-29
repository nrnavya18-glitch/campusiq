import { supabase } from "@/integrations/supabase/client";
import { addDays, addMinutes, format, isBefore, parseISO, startOfDay } from "date-fns";

export interface BookingSlot {
  id: string;
  resource_id: string;
  start_time: string;
  end_time: string;
  status: string;
  purpose: string;
  user_name: string | null;
}

export async function checkConflict(
  resourceId: string,
  startTime: Date,
  endTime: Date,
  excludeBookingId?: string,
): Promise<BookingSlot[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select("id, resource_id, start_time, end_time, status, purpose, user_name")
    .eq("resource_id", resourceId)
    .in("status", ["pending", "approved"])
    .lt("start_time", endTime.toISOString())
    .gt("end_time", startTime.toISOString());
  if (error) throw error;
  const list = (data || []) as BookingSlot[];
  return excludeBookingId ? list.filter((b) => b.id !== excludeBookingId) : list;
}

export async function suggestAlternateSlots(
  resourceId: string,
  desiredStart: Date,
  desiredEnd: Date,
): Promise<{ start: Date; end: Date }[]> {
  const durationMs = desiredEnd.getTime() - desiredStart.getTime();
  const suggestions: { start: Date; end: Date }[] = [];

  const dayStartHour = 8;
  const dayEndHour = 20;

  for (let dayOffset = 0; dayOffset < 4 && suggestions.length < 3; dayOffset++) {
    const day = addDays(startOfDay(desiredStart), dayOffset);
    const { data } = await supabase
      .from("bookings")
      .select("start_time, end_time")
      .eq("resource_id", resourceId)
      .in("status", ["pending", "approved"])
      .gte("start_time", day.toISOString())
      .lt("start_time", addDays(day, 1).toISOString())
      .order("start_time", { ascending: true });

    const bookings = (data || []).map((b) => ({
      start: parseISO(b.start_time),
      end: parseISO(b.end_time),
    }));

    let cursor = new Date(day);
    cursor.setHours(dayStartHour, 0, 0, 0);
    const dayEnd = new Date(day);
    dayEnd.setHours(dayEndHour, 0, 0, 0);

    if (dayOffset === 0 && isBefore(cursor, desiredStart)) cursor = desiredStart;

    for (const b of bookings) {
      if (cursor.getTime() + durationMs <= b.start.getTime()) {
        const slotEnd = new Date(cursor.getTime() + durationMs);
        if (slotEnd <= dayEnd) {
          suggestions.push({ start: new Date(cursor), end: slotEnd });
          if (suggestions.length >= 3) return suggestions;
        }
      }
      if (b.end > cursor) cursor = b.end;
    }
    if (cursor.getTime() + durationMs <= dayEnd.getTime()) {
      suggestions.push({ start: new Date(cursor), end: addMinutes(cursor, durationMs / 60000) });
    }
  }
  return suggestions.slice(0, 3);
}

export function formatSlot(start: Date, end: Date) {
  return `${format(start, "EEE, MMM d • h:mm a")} – ${format(end, "h:mm a")}`;
}
