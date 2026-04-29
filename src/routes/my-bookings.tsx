import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Calendar, MapPin, X } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth-context";
import { BOOKING_STATUS_STYLE, type BookingStatus } from "@/lib/resource-types";
import { useMyBookings, useCancelBooking } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/my-bookings")({
  head: () => ({ meta: [{ title: "My Bookings – CampusIQ" }] }),
  component: MyBookings,
});

interface BookingWithResource {
  id: string;
  purpose: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  resource: { id: string; name: string; location: string | null } | null;
}

function MyBookings() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"all" | BookingStatus>("all");

  const { data: items = [], isLoading } = useMyBookings(user?.id);
  const cancelMutation = useCancelBooking();

  if (!loading && !user) { navigate({ to: "/login" }); return null; }

  const cancel = async (id: string) => {
    try {
      await cancelMutation.mutateAsync(id);
      toast.success("Booking cancelled");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const filtered = tab === "all" ? items : items.filter((i: any) => i.status === tab);

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">My Bookings</h1>
            <p className="mt-1 text-muted-foreground">Track and manage your booking requests.</p>
          </div>
          <Button asChild className="bg-hero-gradient"><Link to="/resources">New booking</Link></Button>
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
          <TabsList className="grid w-full grid-cols-5 sm:w-auto">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="approved">Approved</TabsTrigger>
            <TabsTrigger value="rejected">Rejected</TabsTrigger>
            <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
          </TabsList>

          <TabsContent value={tab} className="mt-6">
            {isLoading ? (
              <Card className="p-12 text-center text-muted-foreground">Loading…</Card>
            ) : filtered.length === 0 ? (
              <Card className="p-12 text-center">
                <Calendar className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
                <h3 className="font-semibold">No bookings yet</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {tab === "all" ? "You haven't made any bookings." : `No ${tab} bookings.`}
                </p>
                <Button asChild variant="outline" className="mt-4"><Link to="/resources">Browse resources</Link></Button>
              </Card>
            ) : (
              <div className="grid gap-3">
                {filtered.map((b) => {
                  const future = new Date(b.end_time) > new Date();
                  const isPast = new Date(b.start_time) < new Date();
                  const canCancel = future && (b.status === "pending" || b.status === "approved");
                  return (
                    <Card key={b.id} className={cn("flex flex-col gap-3 p-4 shadow-card sm:flex-row sm:items-center sm:justify-between", isPast && "opacity-60")}>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{b.resource?.name || "Unknown"}</span>
                          <Badge className={cn("border capitalize", BOOKING_STATUS_STYLE[b.status])}>{b.status}</Badge>
                          {isPast && <Badge variant="outline" className="border-muted-foreground/30 text-muted-foreground">Past</Badge>}
                        </div>
                        <div className="text-sm text-muted-foreground">{b.purpose}</div>
                        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {format(new Date(b.start_time), "EEE MMM d, h:mm a")} – {format(new Date(b.end_time), "h:mm a")}</span>
                          {b.resource?.location && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {b.resource.location}</span>}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {b.resource && <Button asChild variant="outline" size="sm"><Link to="/resources/$id" params={{ id: b.resource.id }}>View</Link></Button>}
                        {canCancel && (
                          <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10" onClick={() => cancel(b.id)}>
                            <X className="mr-1 h-4 w-4" /> Cancel
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
