import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Edit, Trash2, Wrench } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { AppLayout } from "@/components/layout";
import { useRequireAdmin } from "@/lib/use-require-admin";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useResources, useUpdateResource, useDeleteResource, QK } from "@/lib/queries";
import { TYPE_LABEL, STATUS_STYLE, type Resource, type ResourceType, type ResourceStatus } from "@/lib/resource-types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/resources")({
  head: () => ({ meta: [{ title: "Manage Resources – Admin" }] }),
  component: AdminResources,
});

const AMENITIES = ["Projector", "AC", "WiFi", "Whiteboard", "Audio System", "Stage", "Workstations", "GPU Workstations", "Video Conferencing", "HDMI", "VGA"];

function AdminResources() {
  const { ready } = useRequireAdmin();
  const { data: resources = [] } = useResources();
  const updateMutation = useUpdateResource();
  const deleteMutation = useDeleteResource();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Resource | null>(null);
  const blank = { name: "", type: "classroom" as ResourceType, capacity: 0, location: "", amenities: [] as string[], status: "available" as ResourceStatus, description: "", image_url: "" };
  const [form, setForm] = useState(blank);

  const openNew = () => { setEditing(null); setForm(blank); setOpen(true); };
  const openEdit = (r: Resource) => {
    setEditing(r);
    setForm({ name: r.name, type: r.type, capacity: r.capacity, location: r.location || "", amenities: r.amenities, status: r.status, description: r.description || "", image_url: r.image_url || "" });
    setOpen(true);
  };

  const save = async () => {
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      capacity: z.number().min(0).max(10000),
      location: z.string().trim().max(200).optional(),
    });
    const parsed = schema.safeParse({ name: form.name, capacity: form.capacity, location: form.location });
    if (!parsed.success) { toast.error(parsed.error.errors[0].message); return; }

    const payload = { ...form, location: form.location || null, description: form.description || null, image_url: form.image_url || null };
    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.id, payload });
        toast.success("Resource updated");
      } else {
        const { error } = await supabase.from("resources").insert(payload);
        if (error) throw error;
        qc.invalidateQueries({ queryKey: QK.resources });
        toast.success("Resource added");
      }
      setOpen(false);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this resource? Existing bookings will be removed.")) return;
    try {
      await deleteMutation.mutateAsync(id);
      toast.success("Resource deleted");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const toggleMaintenance = async (r: Resource) => {
    const next: ResourceStatus = r.status === "maintenance" ? "available" : "maintenance";
    try {
      await updateMutation.mutateAsync({ id: r.id, payload: { status: next } });
      toast.success(`Set to ${next}`);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (!ready) return <AppLayout withSidebar><div className="p-12">Loading…</div></AppLayout>;

  return (
    <AppLayout withSidebar>
      <div className="container mx-auto px-4 py-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Manage Resources</h1>
            <p className="mt-1 text-muted-foreground">Create, edit, and toggle availability of campus resources.</p>
          </div>
          <Button onClick={openNew} className="bg-hero-gradient"><Plus className="mr-2 h-4 w-4" />Add Resource</Button>
        </div>

        <Card className="overflow-hidden shadow-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Capacity</TableHead>
                <TableHead>Location</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {resources.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell><Badge variant="outline">{TYPE_LABEL[r.type]}</Badge></TableCell>
                  <TableCell>{r.capacity || "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{r.location}</TableCell>
                  <TableCell><Badge className={cn("border capitalize", STATUS_STYLE[r.status])}>{r.status}</Badge></TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => toggleMaintenance(r)} title="Toggle maintenance">
                        <Wrench className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => openEdit(r)}><Edit className="h-4 w-4" /></Button>
                      <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10" onClick={() => remove(r.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {resources.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No resources yet</TableCell></TableRow>}
            </TableBody>
          </Table>
        </Card>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Edit resource" : "Add new resource"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as ResourceType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["classroom", "lab", "seminar_hall", "equipment"] as ResourceType[]).map((t) => (
                      <SelectItem key={t} value={t}>{TYPE_LABEL[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Capacity</Label>
                <Input type="number" min={0} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: parseInt(e.target.value) || 0 })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Location</Label>
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as ResourceStatus })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="available">Available</SelectItem>
                  <SelectItem value="booked">Booked</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Amenities</Label>
              <div className="grid grid-cols-2 gap-2">
                {AMENITIES.map((a) => (
                  <label key={a} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={form.amenities.includes(a)}
                      onCheckedChange={(c) => {
                        setForm({ ...form, amenities: c ? [...form.amenities, a] : form.amenities.filter((x) => x !== a) });
                      }}
                    />
                    {a}
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} className="bg-hero-gradient">{editing ? "Save changes" : "Create resource"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
