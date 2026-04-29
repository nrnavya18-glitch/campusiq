import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Download, CheckCircle2, X } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout";
import { useRequireAdmin } from "@/lib/use-require-admin";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BOOKING_STATUS_STYLE, type BookingStatus } from "@/lib/resource-types";
import { useResources, useAllBookings, useUpdateBookingStatus } from "@/lib/queries";
import { detectConflicts } from "./dashboard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/bookings")({
  head: () => ({ meta: [{ title: "All Bookings – Admin" }] }),
  component: AdminBookings,
});

function AdminBookings() {
  const { ready } = useRequireAdmin();
  const { data: bookings = [] } = useAllBookings();
  const { data: resources = [] } = useResources();
  const updateMutation = useUpdateBookingStatus();
  const [statusFilter, setStatusFilter] = useState<"all" | BookingStatus>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const conflictIds = useMemo(() => {
    const ids = new Set<string>();
    detectConflicts(bookings).forEach((c) => c.bookings.forEach((b) => ids.add(b.id)));
    return ids;
  }, [bookings]);

  const filtered = useMemo(() =>
    statusFilter === "all" ? bookings : bookings.filter((b) => b.status === statusFilter),
  [bookings, statusFilter]);

  const update = async (ids: string[], status: BookingStatus) => {
    try {
      await updateMutation.mutateAsync({ ids, status });
      toast.success(`${ids.length} booking(s) ${status}`);
      setSelected(new Set());
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const exportCsv = () => {
    const rows = [
      ["Resource", "User", "Email", "Purpose", "Start", "End", "Attendees", "Status"],
      ...filtered.map((b) => [
        resources.find((r) => r.id === b.resource_id)?.name || "",
        b.user_name || "", b.user_email || "", b.purpose,
        b.start_time, b.end_time, String(b.attendees), b.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `bookings-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  if (!ready) return <AppLayout withSidebar><div className="p-12">Loading…</div></AppLayout>;

  const allSelected = filtered.length > 0 && filtered.every((b) => selected.has(b.id));

  return (
    <AppLayout withSidebar>
      <div className="container mx-auto px-4 py-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">All Bookings</h1>
            <p className="mt-1 text-muted-foreground">Approve, reject, and manage every booking request.</p>
          </div>
          <Button variant="outline" onClick={exportCsv}><Download className="mr-2 h-4 w-4" /> Export CSV</Button>
        </div>

        <Card className="mb-4 flex flex-wrap items-center gap-3 p-4 shadow-card">
          <div className="text-sm font-medium">Status:</div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          {selected.size > 0 && (
            <div className="ml-auto flex gap-2">
              <Button size="sm" className="bg-success text-success-foreground hover:opacity-90" onClick={() => update(Array.from(selected), "approved")}>
                Approve {selected.size}
              </Button>
              <Button size="sm" variant="destructive" onClick={() => update(Array.from(selected), "rejected")}>
                Reject {selected.size}
              </Button>
            </div>
          )}
        </Card>

        <Card className="overflow-hidden shadow-card">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox checked={allSelected} onCheckedChange={(c) => setSelected(c ? new Set(filtered.map((b) => b.id)) : new Set())} />
                  </TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Purpose</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Attendees</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((b) => {
                  const conflict = conflictIds.has(b.id);
                  return (
                    <TableRow key={b.id} className={conflict ? "bg-warning/10" : ""}>
                      <TableCell>
                        <Checkbox
                          checked={selected.has(b.id)}
                          onCheckedChange={(c) => {
                            const next = new Set(selected);
                            c ? next.add(b.id) : next.delete(b.id);
                            setSelected(next);
                          }}
                        />
                      </TableCell>
                      <TableCell className="font-medium">
                        {resources.find((r) => r.id === b.resource_id)?.name || "—"}
                        {conflict && <Badge variant="outline" className="ml-2 border-warning/40 bg-warning/15 text-warning-foreground">Conflict</Badge>}
                      </TableCell>
                      <TableCell><div className="text-sm">{b.user_name}</div><div className="text-xs text-muted-foreground">{b.user_email}</div></TableCell>
                      <TableCell className="max-w-[180px] truncate">{b.purpose}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {format(new Date(b.start_time), "MMM d, h:mm a")}<br/>
                        – {format(new Date(b.end_time), "h:mm a")}
                      </TableCell>
                      <TableCell>{b.attendees}</TableCell>
                      <TableCell><Badge className={cn("border capitalize", BOOKING_STATUS_STYLE[b.status])}>{b.status}</Badge></TableCell>
                      <TableCell className="text-right">
                        {b.status === "pending" && (
                          <div className="inline-flex gap-1">
                            <Button size="sm" variant="ghost" className="text-success hover:bg-success/10" onClick={() => update([b.id], "approved")}>
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10" onClick={() => update([b.id], "rejected")}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {filtered.length === 0 && (
                  <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No bookings to show.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
