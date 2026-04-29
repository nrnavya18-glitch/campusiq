/**
 * /waitlist  — User's waitlist entries
 * Shows all resources the user is waiting for, with position and option to leave.
 */
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Clock, MapPin, X, ListOrdered } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { useMyWaitlist, useLeaveWaitlist } from "@/lib/queries";

export const Route = createFileRoute("/waitlist")({
  head: () => ({ meta: [{ title: "My Waitlist – CampusIQ" }] }),
  component: WaitlistPage,
});

interface WaitlistEntry {
  id: string;
  purpose: string;
  start_time: string;
  end_time: string;
  position: number;
  created_at: string;
  resource: { id: string; name: string; location: string | null } | null;
}

function WaitlistPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { data: items = [], isLoading } = useMyWaitlist(user?.id);
  const leaveMutation = useLeaveWaitlist();

  if (!loading && !user) { navigate({ to: "/login" }); return null; }

  const leave = async (id: string) => {
    try {
      await leaveMutation.mutateAsync(id);
      toast.success("Removed from waitlist");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">My Waitlist</h1>
            <p className="mt-1 text-muted-foreground">
              You'll be automatically booked when a slot opens up.
            </p>
          </div>
          <Button asChild className="bg-hero-gradient">
            <Link to="/resources">Browse Resources</Link>
          </Button>
        </div>

        {isLoading ? (
          <Card className="p-12 text-center text-muted-foreground">Loading…</Card>
        ) : items.length === 0 ? (
          <Card className="p-12 text-center shadow-card">
            <ListOrdered className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            <h3 className="font-semibold">No waitlist entries</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              When a slot you want is taken, you can join the waitlist from the booking page.
            </p>
            <Button asChild variant="outline" className="mt-4">
              <Link to="/resources">Browse Resources</Link>
            </Button>
          </Card>
        ) : (
          <div className="grid gap-3">
            {items.map((item) => (
              <Card key={item.id} className="flex flex-col gap-3 p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{item.resource?.name || "Unknown"}</span>
                    <Badge variant="outline" className="border-primary/30 bg-primary/5 text-primary">
                      #{item.position} in queue
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground">{item.purpose}</div>
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {format(new Date(item.start_time), "EEE MMM d, h:mm a")} – {format(new Date(item.end_time), "h:mm a")}
                    </span>
                    {item.resource?.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" /> {item.resource.location}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  {item.resource && (
                    <Button asChild variant="outline" size="sm">
                      <Link to="/resources/$id" params={{ id: item.resource.id }}>View</Link>
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:bg-destructive/10"
                    onClick={() => leave(item.id)}
                  >
                    <X className="mr-1 h-4 w-4" /> Leave
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
