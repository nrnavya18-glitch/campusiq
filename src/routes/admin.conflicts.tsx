import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout";
import { useRequireAdmin } from "@/lib/use-require-admin";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { type Booking, type Resource } from "@/lib/resource-types";
import { detectConflicts } from "./dashboard";

export const Route = createFileRoute("/admin/conflicts")({
  head: () => ({ meta: [{ title: "Conflicts – Admin" }] }),
  component: ConflictsPage,
});

function ConflictsPage() {
  const { ready } = useRequireAdmin();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!ready) return;
    (async () => {
      const [{ data: b }, { data: r }] = await Promise.all([
        supabase.from("bookings").select("*"),
        supabase.from("resources").select("*"),
      ]);
      setBookings((b || []) as Booking[]);
      setResources((r || []) as Resource[]);
    })();
  }, [ready, tick]);

  const conflictGroups = useMemo(() => detectConflicts(bookings), [bookings]);

  const resolve = async (keepId: string, rejectIds: string[]) => {
    const { error } = await supabase.from("bookings").update({ status: "rejected" }).in("id", rejectIds);
    if (error) toast.error(error.message);
    else { toast.success("Conflict resolved"); setTick((t) => t + 1); }
  };

  if (!ready) return <AppLayout withSidebar><div className="p-12">Loading…</div></AppLayout>;

  return (
    <AppLayout withSidebar>
      <div className="container mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">Conflict Management</h1>
          <p className="mt-1 text-muted-foreground">Overlapping bookings detected across resources.</p>
        </div>

        {conflictGroups.length === 0 ? (
          <Card className="p-12 text-center shadow-card">
            <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-success" />
            <h3 className="text-lg font-semibold">No active conflicts</h3>
            <p className="mt-1 text-sm text-muted-foreground">All bookings are non-overlapping.</p>
          </Card>
        ) : (
          <div className="space-y-4">
            {conflictGroups.map((g) => {
              const r = resources.find((x) => x.id === g.resource_id);
              return (
                <Card key={g.resource_id} className="overflow-hidden shadow-card">
                  <div className="flex items-center gap-2 border-b border-border bg-warning/10 px-5 py-3">
                    <AlertTriangle className="h-4 w-4 text-warning-foreground" />
                    <span className="font-semibold">{r?.name || g.resource_id}</span>
                    <Badge variant="outline" className="ml-auto">{g.bookings.length} conflicting</Badge>
                  </div>
                  <div className="divide-y divide-border">
                    {g.bookings.map((b) => {
                      const others = g.bookings.filter((x) => x.id !== b.id).map((x) => x.id);
                      return (
                        <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                          <div>
                            <div className="font-medium">{b.purpose}</div>
                            <div className="text-xs text-muted-foreground">
                              {b.user_name || b.user_email} • {format(new Date(b.start_time), "MMM d, h:mm a")} – {format(new Date(b.end_time), "h:mm a")}
                            </div>
                            <Badge variant="outline" className="mt-1 capitalize">{b.status}</Badge>
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" className="border-success/40 text-success hover:bg-success/10" onClick={() => resolve(b.id, others)}>
                              <CheckCircle2 className="mr-1 h-4 w-4" /> Keep this
                            </Button>
                            <Button size="sm" variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10" onClick={() => resolve("", [b.id])}>
                              <X className="mr-1 h-4 w-4" /> Reject
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
