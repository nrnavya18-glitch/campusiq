import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, LineChart, Line,
  PieChart, Pie, Cell, CartesianGrid, Legend,
} from "recharts";
import { format, subDays, startOfDay, addDays } from "date-fns";
import { AppLayout } from "@/components/layout";
import { useRequireAdmin } from "@/lib/use-require-admin";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { TYPE_LABEL, type Booking, type Resource } from "@/lib/resource-types";

export const Route = createFileRoute("/admin/analytics")({
  head: () => ({ meta: [{ title: "Analytics – Admin" }] }),
  component: Analytics,
});

const COLORS = ["var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)", "var(--color-chart-4)", "var(--color-chart-5)"];

function Analytics() {
  const { ready } = useRequireAdmin();
  const [resources, setResources] = useState<Resource[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [from, setFrom] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(new Date(), "yyyy-MM-dd"));

  useEffect(() => {
    if (!ready) return;
    (async () => {
      const [{ data: r }, { data: b }] = await Promise.all([
        supabase.from("resources").select("*"),
        supabase.from("bookings").select("*"),
      ]);
      setResources((r || []) as Resource[]);
      setBookings((b || []) as Booking[]);
    })();
  }, [ready]);

  const inRange = useMemo(() => {
    const f = new Date(from), t = addDays(new Date(to), 1);
    return bookings.filter((b) => new Date(b.start_time) >= f && new Date(b.start_time) < t);
  }, [bookings, from, to]);

  const utilization = useMemo(() => {
    return resources.map((r) => {
      const hrs = inRange
        .filter((b) => b.resource_id === r.id && (b.status === "approved" || b.status === "pending"))
        .reduce((a, b) => a + (new Date(b.end_time).getTime() - new Date(b.start_time).getTime()) / 3_600_000, 0);
      const days = Math.max(1, (new Date(to).getTime() - new Date(from).getTime()) / 86_400_000);
      const cap = days * 12;
      return { name: r.name, util: Math.min(100, Math.round((hrs / cap) * 100)) };
    }).sort((a, b) => b.util - a.util);
  }, [resources, inRange, from, to]);

  const peakHours = useMemo(() => {
    const counts: Record<number, number> = {};
    for (let h = 8; h <= 20; h++) counts[h] = 0;
    inRange.forEach((b) => {
      const h = new Date(b.start_time).getHours();
      if (h >= 8 && h <= 20) counts[h]++;
    });
    return Object.entries(counts).map(([h, count]) => ({ hour: `${h}:00`, count }));
  }, [inRange]);

  const statusDist = useMemo(() => {
    const counts: Record<string, number> = { approved: 0, pending: 0, rejected: 0, cancelled: 0 };
    inRange.forEach((b) => counts[b.status]++);
    return Object.entries(counts).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value }));
  }, [inRange]);

  const weekly = useMemo(() => {
    const weeks: { week: string; bookings: number }[] = [];
    for (let i = 3; i >= 0; i--) {
      const start = startOfDay(subDays(new Date(), (i + 1) * 7 - 1));
      const end = addDays(start, 7);
      weeks.push({
        week: `Week ${4 - i}`,
        bookings: bookings.filter((b) => new Date(b.created_at) >= start && new Date(b.created_at) < end).length,
      });
    }
    return weeks;
  }, [bookings]);

  if (!ready) return <AppLayout withSidebar><div className="p-12">Loading…</div></AppLayout>;

  return (
    <AppLayout withSidebar>
      <div className="container mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="mt-1 text-muted-foreground">Insight into booking patterns and resource usage.</p>
        </div>

        <Card className="mb-6 flex flex-wrap items-end gap-4 p-4 shadow-card">
          <div className="space-y-1">
            <Label className="text-xs">From</Label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">To</Label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="ml-auto text-sm text-muted-foreground">{inRange.length} bookings in range</div>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5 shadow-card">
            <h3 className="mb-4 text-sm font-semibold">Utilization by Resource</h3>
            <ResponsiveContainer width="100%" height={Math.max(200, utilization.length * 36)}>
              <BarChart data={utilization} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis type="number" unit="%" tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                <Bar dataKey="util" fill="var(--color-chart-1)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-5 shadow-card">
            <h3 className="mb-4 text-sm font-semibold">Peak Booking Hours (8 AM – 8 PM)</h3>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={peakHours} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="hour" tick={{ fontSize: 10 }} stroke="var(--color-muted-foreground)" />
                <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" allowDecimals={false} />
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                <Bar dataKey="count" fill="var(--color-chart-2)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-5 shadow-card">
            <h3 className="mb-4 text-sm font-semibold">Booking Status Distribution</h3>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={statusDist} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90}>
                  {statusDist.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-5 shadow-card">
            <h3 className="mb-4 text-sm font-semibold">Weekly Booking Trend</h3>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={weekly} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
                <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" allowDecimals={false} />
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                <Line type="monotone" dataKey="bookings" stroke="var(--color-chart-3)" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <Card className="mt-4 p-5 shadow-card">
          <h3 className="mb-4 text-sm font-semibold">Top Used Resources</h3>
          <div className="space-y-3">
            {utilization.slice(0, 6).map((u) => (
              <div key={u.name}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-medium">{u.name}</span>
                  <span className={u.util > 70 ? "text-success font-semibold" : u.util > 30 ? "text-warning-foreground" : "text-destructive"}>{u.util}%</span>
                </div>
                <Progress value={u.util} className="h-2" />
              </div>
            ))}
            {utilization.length === 0 && <p className="text-sm text-muted-foreground">No data in range.</p>}
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
