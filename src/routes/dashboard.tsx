import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Building2, Calendar, TrendingUp, AlertTriangle, ArrowRight, CheckCircle2, X } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, LineChart, Line, PieChart, Pie, Cell, CartesianGrid } from "recharts";
import { format, subDays, startOfDay, isAfter } from "date-fns";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout";
import { useRequireAdmin } from "@/lib/use-require-admin";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BOOKING_STATUS_STYLE, type Booking, type Resource } from "@/lib/resource-types";
import { useResources, useAllBookings, useUpdateBookingStatus } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Admin Dashboard – CampusIQ" }] }),
  component: Dashboard,
});

const TYPE_COLORS = ["var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)", "var(--color-chart-4)"];

function Dashboard() {
  const { ready } = useRequireAdmin();
  const { data: resources = [] } = useResources();
  const { data: bookings = [], refetch } = useAllBookings();
  const updateStatus = useUpdateBookingStatus();

  const stats = useMemo(() => {
    const today = startOfDay(new Date());
    const todays = bookings.filter((b) => isAfter(new Date(b.start_time), today) && new Date(b.start_time).getDate() === today.getDate());
    const totalHours = bookings
      .filter((b) => b.status === "approved" || b.status === "pending")
      .reduce((acc, b) => acc + (new Date(b.end_time).getTime() - new Date(b.start_time).getTime()) / 3_600_000, 0);
    const cap = Math.max(1, resources.length) * 12 * 30;
    return {
      resources: resources.length,
      todays: todays.length,
      utilization: Math.min(100, Math.round((totalHours / cap) * 100)),
      conflicts: detectConflicts(bookings).length,
    };
  }, [resources, bookings]);

  const occupancy = useMemo(() => {
    return resources.map((r) => {
      const hrs = bookings
        .filter((b) => b.resource_id === r.id && (b.status === "approved" || b.status === "pending"))
        .reduce((a, b) => a + (new Date(b.end_time).getTime() - new Date(b.start_time).getTime()) / 3_600_000, 0);
      return { name: r.name.length > 18 ? r.name.slice(0, 16) + "…" : r.name, occupancy: Math.min(100, Math.round((hrs / 360) * 100)) };
    }).sort((a, b) => b.occupancy - a.occupancy).slice(0, 8);
  }, [resources, bookings]);

  const trend = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => startOfDay(subDays(new Date(), 6 - i)));
    return days.map((d) => ({
      day: format(d, "EEE"),
      bookings: bookings.filter((b) => {
        const created = new Date(b.created_at);
        return created >= d && created < new Date(d.getTime() + 86400000);
      }).length,
    }));
  }, [bookings]);

  const typeBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    resources.forEach((r) => { counts[r.type] = (counts[r.type] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [resources]);

  const conflicts = useMemo(() => detectConflicts(bookings), [bookings]);

  const recent = bookings.slice(0, 8);

  const handleUpdateStatus = async (id: string, status: "approved" | "rejected") => {
    try {
      await updateStatus.mutateAsync({ ids: [id], status });
      toast.success(`Booking ${status}`);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (!ready) return <AppLayout withSidebar><div className="p-12">Loading…</div></AppLayout>;

  return (
    <AppLayout withSidebar>
      <div className="container mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="mt-1 text-muted-foreground">Real-time overview of campus resource usage.</p>
        </div>

        {/* KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi icon={Building2} label="Total Resources" value={stats.resources} accent="primary" />
          <Kpi icon={Calendar} label="Today's Bookings" value={stats.todays} accent="primary-glow" />
          <Kpi icon={TrendingUp} label="Utilization Rate" value={`${stats.utilization}%`} accent="success" />
          <Kpi icon={AlertTriangle} label="Active Conflicts" value={stats.conflicts} accent="destructive" />
        </div>

        {/* Charts row */}
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <Card className="p-5 shadow-card lg:col-span-2">
            <h3 className="mb-4 text-sm font-semibold">Resource Occupancy</h3>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={occupancy} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" unit="%" />
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                <Bar dataKey="occupancy" fill="var(--color-chart-1)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-5 shadow-card">
            <h3 className="mb-4 text-sm font-semibold">Resource Types</h3>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={typeBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={2}>
                  {typeBreakdown.map((_, i) => <Cell key={i} fill={TYPE_COLORS[i % TYPE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-2 grid grid-cols-2 gap-1 text-xs">
              {typeBreakdown.map((t, i) => (
                <div key={t.name} className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: TYPE_COLORS[i % TYPE_COLORS.length] }} />
                  <span className="capitalize text-muted-foreground">{t.name.replace("_", " ")}</span>
                  <span className="ml-auto font-medium">{t.value}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <Card className="p-5 shadow-card lg:col-span-2">
            <h3 className="mb-4 text-sm font-semibold">Booking Trend (last 7 days)</h3>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={trend} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" allowDecimals={false} />
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                <Line type="monotone" dataKey="bookings" stroke="var(--color-chart-2)" strokeWidth={2.5} dot={{ r: 4, fill: "var(--color-chart-2)" }} />
              </LineChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Conflict Alerts</h3>
              <Badge variant="outline">{conflicts.length}</Badge>
            </div>
            {conflicts.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-success" /> No conflicts detected
              </div>
            ) : (
              <ul className="space-y-2 text-sm">
                {conflicts.slice(0, 4).map((c, i) => (
                  <li key={i} className="rounded-md border border-warning/30 bg-warning/10 p-2">
                    <div className="text-xs font-medium">{resources.find((r) => r.id === c.resource_id)?.name}</div>
                    <div className="text-[11px] text-muted-foreground">{c.bookings.length} overlapping bookings</div>
                  </li>
                ))}
                <Button asChild size="sm" variant="outline" className="w-full"><Link to="/admin/conflicts">View all <ArrowRight className="ml-1 h-3 w-3" /></Link></Button>
              </ul>
            )}
          </Card>
        </div>

        {/* Recent bookings */}
        <Card className="mt-6 shadow-card">
          <div className="flex items-center justify-between border-b border-border p-4">
            <h3 className="text-sm font-semibold">Recent Bookings</h3>
            <Button asChild variant="ghost" size="sm"><Link to="/admin/bookings">View all <ArrowRight className="ml-1 h-3 w-3" /></Link></Button>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Resource</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium">{resources.find((r) => r.id === b.resource_id)?.name || "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{b.user_name || b.user_email}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{format(new Date(b.start_time), "MMM d, h:mm a")}</TableCell>
                    <TableCell><Badge className={cn("border capitalize", BOOKING_STATUS_STYLE[b.status])}>{b.status}</Badge></TableCell>
                    <TableCell className="text-right">
                      {b.status === "pending" && (
                        <div className="inline-flex gap-1">
                          <Button size="sm" variant="ghost" className="text-success hover:bg-success/10" onClick={() => handleUpdateStatus(b.id, "approved")}>
                            <CheckCircle2 className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10" onClick={() => handleUpdateStatus(b.id, "rejected")}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {recent.length === 0 && (
                  <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No bookings yet</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}

function Kpi({ icon: Icon, label, value, accent }: { icon: any; label: string; value: number | string; accent: "primary" | "primary-glow" | "success" | "destructive" }) {
  const accentMap = {
    primary: "bg-primary/10 text-primary",
    "primary-glow": "bg-primary-glow/10 text-primary-glow",
    success: "bg-success/15 text-success",
    destructive: "bg-destructive/15 text-destructive",
  } as const;
  return (
    <Card className="p-5 shadow-card">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
          <div className="mt-2 text-3xl font-bold tracking-tight">{value}</div>
        </div>
        <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg", accentMap[accent])}><Icon className="h-5 w-5" /></div>
      </div>
    </Card>
  );
}

export function detectConflicts(bookings: Booking[]) {
  const groups: Record<string, Booking[]> = {};
  bookings
    .filter((b) => b.status === "pending" || b.status === "approved")
    .forEach((b) => { (groups[b.resource_id] ||= []).push(b); });
  const out: { resource_id: string; bookings: Booking[] }[] = [];
  for (const [rid, list] of Object.entries(groups)) {
    const overlaps: Booking[] = [];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (
          new Date(list[i].start_time) < new Date(list[j].end_time) &&
          new Date(list[j].start_time) < new Date(list[i].end_time)
        ) {
          if (!overlaps.includes(list[i])) overlaps.push(list[i]);
          if (!overlaps.includes(list[j])) overlaps.push(list[j]);
        }
      }
    }
    if (overlaps.length > 0) out.push({ resource_id: rid, bookings: overlaps });
  }
  return out;
}
