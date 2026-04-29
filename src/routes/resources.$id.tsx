import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, MapPin, Users, Calendar as CalIcon } from "lucide-react";
import { format, addDays, startOfDay, isSameDay } from "date-fns";
import { AppLayout } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { TYPE_ICON, TYPE_LABEL, STATUS_STYLE, type Resource, type Booking } from "@/lib/resource-types";
import { useAuth } from "@/lib/auth-context";
import { useRequireAuth } from "@/lib/use-require-auth";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/resources/$id")({
  head: ({ params }) => ({ meta: [{ title: `Resource ${params.id} – CampusIQ` }] }),
  component: ResourceDetail,
  errorComponent: ({ error }) => (
    <AppLayout><div className="container py-12 text-center text-destructive">{error.message}</div></AppLayout>
  ),
});

function ResourceDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { ready } = useRequireAuth();
  const [resource, setResource] = useState<Resource | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [similar, setSimilar] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data: r } = await supabase.from("resources").select("*").eq("id", id).maybeSingle();
      if (r) {
        setResource(r as Resource);
        const weekFrom = startOfDay(new Date()).toISOString();
        const weekTo = addDays(startOfDay(new Date()), 7).toISOString();
        const [{ data: bks }, { data: sim }] = await Promise.all([
          supabase.from("bookings").select("*").eq("resource_id", id)
            .in("status", ["pending", "approved"]).gte("start_time", weekFrom).lt("start_time", weekTo)
            .order("start_time"),
          supabase.from("resources").select("*").eq("type", r.type).neq("id", id).limit(3),
        ]);
        setBookings((bks || []) as Booking[]);
        setSimilar((sim || []) as Resource[]);
      }
      setLoading(false);
    })();
  }, [id]);

  if (!ready) {
    return <AppLayout><div className="container mx-auto p-6"><Skeleton className="h-96 w-full" /></div></AppLayout>;
  }

  if (loading) {
    return <AppLayout><div className="container mx-auto p-6"><Skeleton className="h-96 w-full" /></div></AppLayout>;
  }
  if (!resource) {
    return <AppLayout><div className="container mx-auto p-12 text-center">Resource not found.</div></AppLayout>;
  }

  const Icon = TYPE_ICON[resource.type];
  const days = Array.from({ length: 7 }, (_, i) => addDays(startOfDay(new Date()), i));

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-6">
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link to="/resources"><ArrowLeft className="mr-2 h-4 w-4" />Back to resources</Link>
        </Button>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <Card className="overflow-hidden shadow-card">
              <div className="relative h-48 bg-hero-gradient">
                <div className="absolute inset-0 flex items-center justify-center opacity-40">
                  <Icon className="h-32 w-32 text-primary-foreground" />
                </div>
              </div>
              <div className="space-y-3 p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold">{resource.name}</h1>
                  <Badge variant="outline">{TYPE_LABEL[resource.type]}</Badge>
                  <Badge className={cn("border", STATUS_STYLE[resource.status])}>{resource.status}</Badge>
                </div>
                {resource.description && <p className="text-sm text-muted-foreground">{resource.description}</p>}
                <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
                  <Info icon={MapPin} label="Location" value={resource.location || "—"} />
                  <Info icon={Users} label="Capacity" value={resource.capacity ? String(resource.capacity) : "N/A"} />
                  <Info icon={CalIcon} label="Bookings (7d)" value={String(bookings.length)} />
                </div>
                <div className="pt-2">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Amenities</div>
                  <div className="flex flex-wrap gap-1.5">
                    {resource.amenities.length === 0 && <span className="text-sm text-muted-foreground">None listed</span>}
                    {resource.amenities.map((a) => <Badge key={a} variant="secondary">{a}</Badge>)}
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-6 shadow-card">
              <h2 className="mb-4 text-lg font-semibold">Week availability</h2>
              <div className="grid grid-cols-7 gap-2">
                {days.map((d) => {
                  const dayBookings = bookings.filter((b) => isSameDay(new Date(b.start_time), d));
                  return (
                    <div key={d.toISOString()} className="rounded-lg border border-border p-2 text-center">
                      <div className="text-[10px] uppercase text-muted-foreground">{format(d, "EEE")}</div>
                      <div className="text-sm font-semibold">{format(d, "d")}</div>
                      <div className="mt-2 space-y-1">
                        {dayBookings.length === 0 ? (
                          <Badge variant="outline" className="w-full justify-center text-[10px] border-success/30 bg-success/10 text-success">Free</Badge>
                        ) : (
                          dayBookings.slice(0, 2).map((b) => (
                            <div key={b.id} className="rounded bg-destructive/10 px-1 py-0.5 text-[9px] text-destructive">
                              {format(new Date(b.start_time), "HH:mm")}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-6 shadow-card">
              <h2 className="mb-4 text-lg font-semibold">Upcoming bookings</h2>
              {bookings.length === 0 ? (
                <p className="text-sm text-muted-foreground">No upcoming bookings.</p>
              ) : (
                <ul className="space-y-2">
                  {bookings.map((b) => (
                    <li key={b.id} className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2 text-sm">
                      <div>
                        <div className="font-medium">{b.purpose}</div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(b.start_time), "EEE MMM d, h:mm a")} – {format(new Date(b.end_time), "h:mm a")}
                        </div>
                      </div>
                      <Badge variant="outline" className="capitalize">{b.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <aside className="space-y-4">
            <Card className="space-y-3 p-6 shadow-elegant">
              <div className="text-sm text-muted-foreground">Ready to use this space?</div>
              <Button asChild size="lg" className="w-full bg-hero-gradient hover:opacity-90" disabled={resource.status !== "available"}>
                <Link to={user ? "/book/$resourceId" : "/login"} params={{ resourceId: resource.id }}>
                  {resource.status === "available" ? "Book This Resource" : "Currently unavailable"}
                </Link>
              </Button>
              <p className="text-xs text-muted-foreground">All booking requests are subject to admin approval.</p>
            </Card>

            {similar.length > 0 && (
              <Card className="p-6 shadow-card">
                <h3 className="mb-3 text-sm font-semibold">Similar resources</h3>
                <ul className="space-y-2">
                  {similar.map((s) => (
                    <li key={s.id}>
                      <Link to="/resources/$id" params={{ id: s.id }} className="block rounded-md border border-border p-3 text-sm hover:bg-muted">
                        <div className="font-medium">{s.name}</div>
                        <div className="text-xs text-muted-foreground">{s.location}</div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </aside>
        </div>
      </div>
    </AppLayout>
  );
}

function Info({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md bg-muted/40 p-3">
      <Icon className="mt-0.5 h-4 w-4 text-primary" />
      <div>
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className="text-sm font-medium">{value}</div>
      </div>
    </div>
  );
}
