/**
 * Centralized React Query hooks for all Supabase data fetching.
 *
 * Benefits over raw useState+useEffect:
 * - Automatic caching — same data isn't re-fetched if already fresh
 * - Background refetch — data stays up to date without manual refresh
 * - Deduplication — multiple components requesting same data = 1 network call
 * - Loading/error states built in
 * - Automatic retry on failure
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Resource, Booking, BookingStatus } from "@/lib/resource-types";

// ── Query Keys ────────────────────────────────────────────────────────────────
// Centralised so invalidation is consistent across the app
export const QK = {
  resources: ["resources"] as const,
  resource: (id: string) => ["resources", id] as const,
  bookings: (userId?: string) => ["bookings", userId ?? "all"] as const,
  bookingsAll: ["bookings", "all"] as const,
  boardBookings: ["board", "bookings"] as const,
  waitlist: (userId: string) => ["waitlist", userId] as const,
};

// ── Resources ─────────────────────────────────────────────────────────────────

export function useResources() {
  return useQuery({
    queryKey: QK.resources,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resources")
        .select("id, name, type, capacity, location, amenities, status, description, image_url, created_at, updated_at")
        .order("name");
      if (error) throw error;
      return (data ?? []) as Resource[];
    },
    staleTime: 60_000, // cache for 1 minute — resources don't change often
  });
}

export function useResource(id: string) {
  return useQuery({
    queryKey: QK.resource(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resources")
        .select("id, name, type, capacity, location, amenities, status, description, image_url, created_at, updated_at")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as Resource | null;
    },
    staleTime: 30_000,
  });
}

// ── Bookings — user's own ─────────────────────────────────────────────────────

export function useMyBookings(userId: string | undefined) {
  return useQuery({
    queryKey: QK.bookings(userId),
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from("bookings")
        .select("id, purpose, start_time, end_time, status, attendees, resource:resources(id, name, location)")
        .eq("user_id", userId)
        .order("start_time", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
    enabled: !!userId,
    staleTime: 15_000,
  });
}

// ── Bookings — admin all ──────────────────────────────────────────────────────

export function useAllBookings() {
  return useQuery({
    queryKey: QK.bookingsAll,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("id, resource_id, user_id, user_name, user_email, purpose, start_time, end_time, attendees, notes, status, created_at, updated_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Booking[];
    },
    staleTime: 10_000,
  });
}

// ── Bookings — resource detail (week view) ────────────────────────────────────

export function useResourceBookings(resourceId: string, weekFrom: string, weekTo: string) {
  return useQuery({
    queryKey: ["bookings", "resource", resourceId, weekFrom],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("id, resource_id, user_id, purpose, start_time, end_time, status, attendees, user_name")
        .eq("resource_id", resourceId)
        .in("status", ["pending", "approved"])
        .gte("start_time", weekFrom)
        .lt("start_time", weekTo)
        .order("start_time");
      if (error) throw error;
      return (data ?? []) as Booking[];
    },
    staleTime: 15_000,
  });
}

// ── Bookings — board (today only) ─────────────────────────────────────────────

export function useBoardBookings() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  return useQuery({
    queryKey: QK.boardBookings,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("id, resource_id, user_id, user_name, purpose, start_time, end_time, status, attendees")
        .in("status", ["approved", "pending"])
        .gte("end_time", today.toISOString())
        .lt("start_time", tomorrow.toISOString())
        .order("start_time");
      if (error) throw error;
      return (data ?? []) as Booking[];
    },
    staleTime: 15_000,
    refetchInterval: 30_000, // auto-refetch every 30s for the live board
  });
}

// ── Similar resources ─────────────────────────────────────────────────────────

export function useSimilarResources(type: string, excludeId: string) {
  return useQuery({
    queryKey: ["resources", "similar", type, excludeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resources")
        .select("id, name, location, type, status")
        .eq("type", type)
        .neq("id", excludeId)
        .limit(3);
      if (error) throw error;
      return (data ?? []) as Pick<Resource, "id" | "name" | "location" | "type" | "status">[];
    },
    staleTime: 60_000,
  });
}

// ── Waitlist ──────────────────────────────────────────────────────────────────

export function useMyWaitlist(userId: string | undefined) {
  return useQuery({
    queryKey: QK.waitlist(userId ?? ""),
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from("waitlist")
        .select("id, purpose, start_time, end_time, position, created_at, resource:resources(id, name, location)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
    enabled: !!userId,
    staleTime: 15_000,
  });
}

// ── Mutations ─────────────────────────────────────────────────────────────────

export function useCancelBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("bookings")
        .update({ status: "cancelled" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
    },
  });
}

export function useUpdateBookingStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: BookingStatus }) => {
      const { error } = await supabase
        .from("bookings")
        .update({ status })
        .in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
    },
  });
}

export function useLeaveWaitlist() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("waitlist").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["waitlist"] });
    },
  });
}

export function useUpdateResource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Partial<Resource> }) => {
      const { error } = await supabase.from("resources").update(payload).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.resources });
    },
  });
}

export function useDeleteResource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("resources").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.resources });
    },
  });
}
