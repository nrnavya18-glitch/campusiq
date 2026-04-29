/**
 * /board  — Real-time Room Availability Board
 *
 * Shows every resource's live status — what's happening now,
 * what's coming up next, and what's free.
 * Auto-updates via Supabase Realtime subscriptions.
 * Designed to be displayed on a TV/screen outside rooms.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format, isWithinInterval, addMinutes } from "date-fns";
import { Wifi, Clock, Users, MapPin, CheckCircle2, AlertCircle, Wrench, Tv2 } from "lucide-react";
import { AppLayout } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { TYPE_ICON, TYPE_LABEL, type Resource, type Booking } from "@/lib/resource-types";
import { useResources, useBoardBookings } from "@/lib/queries";
import { useRequireAuth } from "@/lib/use-require-auth";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/board")({
  head: () => ({ meta: [{ title: "Live Room Board – CampusIQ" }] }),
  component: BoardPage,
});

interface RoomStatus {
  resource: Resource;
  currentBooking: Booking | null;
  nextBooking: Booking | null;
  status: "occupied" | "free" | "maintenance" | "starting-soon";
}

function BoardPage() {
  const { ready } = useRequireAuth();
  const [now, setNow] = useState(new Date());

  // Tick every 30 seconds to refresh "now"
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(interval);
  }, []);

  // React Query handles fetching + auto-refetch every 30s
  const { data: resources = [], dataUpdatedAt } = useResources();
  const { data: bookings = [] } = useBoardBookings();

  // Supabase Realtime — invalidate React Query cache on any booking change
  const qc = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel("board-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () => {
        qc.invalidateQueries({ queryKey: ["board", "bookings"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [qc]);

  const lastUpdated = new Date(dataUpdatedAt);

  if (!ready) return (
    <AppLayout>
      <div className="container mx-auto px-4 py-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    </AppLayout>
  );

  const roomStatuses = useMemo((): RoomStatus[] => {
    return resources.map((resource) => {
      const resourceBookings = bookings.filter((b) => b.resource_id === resource.id);

      const currentBooking = resourceBookings.find((b) =>
        isWithinInterval(now, {
          start: new Date(b.start_time),
          end: new Date(b.end_time),
        })
      ) || null;

      const nextBooking = resourceBookings
        .filter((b) => new Date(b.start_time) > now)
        .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())[0] || null;

      // "Starting soon" = next booking within 15 minutes
      const startingSoon = nextBooking
        ? isWithinInterval(new Date(nextBooking.start_time), {
            start: now,
            end: addMinutes(now, 15),
          })
        : false;

      let status: RoomStatus["status"] = "free";
      if (resource.status === "maintenance") status = "maintenance";
      else if (currentBooking) status = "occupied";
      else if (startingSoon) status = "starting-soon";

      return { resource, currentBooking, nextBooking, status };
    });
  }, [resources, bookings, now]);

  const counts = useMemo(() => ({
    occupied: roomStatuses.filter((r) => r.status === "occupied").length,
    free: roomStatuses.filter((r) => r.status === "free").length,
    soon: roomStatuses.filter((r) => r.status === "starting-soon").length,
    maintenance: roomStatuses.filter((r) => r.status === "maintenance").length,
  }), [roomStatuses]);

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-hero-gradient shadow-elegant">
              <Tv2 className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Live Room Board</h1>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Wifi className="h-3 w-3 text-success" />
                Live · Updated {format(lastUpdated, "h:mm:ss a")}
              </div>
            </div>
          </div>

          {/* Summary pills */}
          <div className="flex flex-wrap gap-2">
            <Pill color="destructive" label="Occupied" count={counts.occupied} />
            <Pill color="warning" label="Starting Soon" count={counts.soon} />
            <Pill color="success" label="Free" count={counts.free} />
            <Pill color="muted" label="Maintenance" count={counts.maintenance} />
          </div>
        </div>

        {/* Room grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {roomStatuses.map(({ resource, currentBooking, nextBooking, status }) => {
            const Icon = TYPE_ICON[resource.type];
            return (
              <Card
                key={resource.id}
                className={cn(
                  "overflow-hidden border-2 shadow-card transition-all",
                  status === "occupied" && "border-destructive/40",
                  status === "starting-soon" && "border-warning/40",
                  status === "free" && "border-success/30",
                  status === "maintenance" && "border-border",
                )}
              >
                {/* Status bar */}
                <div className={cn(
                  "px-4 py-2 flex items-center justify-between",
                  status === "occupied" && "bg-destructive/10",
                  status === "starting-soon" && "bg-warning/10",
                  status === "free" && "bg-success/10",
                  status === "maintenance" && "bg-muted",
                )}>
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "h-2.5 w-2.5 rounded-full",
                      status === "occupied" && "bg-destructive animate-pulse",
                      status === "starting-soon" && "bg-warning animate-pulse",
                      status === "free" && "bg-success",
                      status === "maintenance" && "bg-muted-foreground",
                    )} />
                    <span className={cn(
                      "text-xs font-semibold uppercase tracking-wider",
                      status === "occupied" && "text-destructive",
                      status === "starting-soon" && "text-warning-foreground",
                      status === "free" && "text-success",
                      status === "maintenance" && "text-muted-foreground",
                    )}>
                      {status === "occupied" && "In Use"}
                      {status === "starting-soon" && "Starting Soon"}
                      {status === "free" && "Available"}
                      {status === "maintenance" && "Maintenance"}
                    </span>
                  </div>
                  <Badge variant="outline" className="text-[10px]">{TYPE_LABEL[resource.type]}</Badge>
                </div>

                {/* Room info */}
                <div className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                      status === "occupied" ? "bg-destructive/10 text-destructive" :
                      status === "free" ? "bg-success/10 text-success" :
                      "bg-muted text-muted-foreground"
                    )}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold leading-tight truncate">{resource.name}</div>
                      {resource.location && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                          <MapPin className="h-3 w-3" /> {resource.location}
                        </div>
                      )}
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Users className="h-3 w-3" /> Capacity {resource.capacity}
                      </div>
                    </div>
                  </div>

                  {/* Current booking */}
                  {currentBooking && (
                    <div className="rounded-md bg-destructive/8 border border-destructive/20 p-3 text-xs space-y-1">
                      <div className="font-semibold text-destructive truncate">{currentBooking.purpose}</div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {format(new Date(currentBooking.start_time), "h:mm a")} – {format(new Date(currentBooking.end_time), "h:mm a")}
                      </div>
                      {currentBooking.user_name && (
                        <div className="text-muted-foreground truncate">{currentBooking.user_name}</div>
                      )}
                    </div>
                  )}

                  {/* Next booking */}
                  {nextBooking && !currentBooking && (
                    <div className="rounded-md bg-muted/50 border border-border p-3 text-xs space-y-1">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Next</div>
                      <div className="font-medium truncate">{nextBooking.purpose}</div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {format(new Date(nextBooking.start_time), "h:mm a")} – {format(new Date(nextBooking.end_time), "h:mm a")}
                      </div>
                    </div>
                  )}

                  {/* Free all day */}
                  {status === "free" && !nextBooking && (
                    <div className="flex items-center gap-2 text-xs text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Free for the rest of the day
                    </div>
                  )}

                  {status === "maintenance" && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Wrench className="h-3.5 w-3.5" /> Under maintenance
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>

        {resources.length === 0 && (
          <Card className="p-12 text-center text-muted-foreground">
            <AlertCircle className="mx-auto mb-3 h-10 w-10 opacity-40" />
            No resources found.
          </Card>
        )}

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Auto-refreshes every 30 seconds · {format(now, "EEEE, MMMM d · h:mm a")}
        </p>
      </div>
    </AppLayout>
  );
}

function Pill({ color, label, count }: { color: string; label: string; count: number }) {
  const styles: Record<string, string> = {
    destructive: "border-destructive/30 bg-destructive/10 text-destructive",
    warning: "border-warning/30 bg-warning/10 text-warning-foreground",
    success: "border-success/30 bg-success/10 text-success",
    muted: "border-border bg-muted text-muted-foreground",
  };
  return (
    <div className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium", styles[color])}>
      <span className="text-base font-bold leading-none">{count}</span>
      {label}
    </div>
  );
}
