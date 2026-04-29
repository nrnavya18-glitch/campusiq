import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, Users, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { AppLayout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { TYPE_ICON, TYPE_LABEL, STATUS_STYLE, type Resource, type ResourceType } from "@/lib/resource-types";
import { useAuth } from "@/lib/auth-context";
import { useResources } from "@/lib/queries";
import { useRequireAuth } from "@/lib/use-require-auth";

export const Route = createFileRoute("/resources")({
  head: () => ({ meta: [{ title: "Resources – CampusIQ" }, { name: "description", content: "Browse and book campus resources." }] }),
  component: ResourcesPage,
});

const TYPES: ("all" | ResourceType)[] = ["all", "classroom", "lab", "seminar_hall", "equipment"];

function ResourcesPage() {
  const { user } = useAuth();
  const { ready } = useRequireAuth();
  const { data: resources, isLoading } = useResources();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"all" | ResourceType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "available" | "booked">("all");
  const [capRange, setCapRange] = useState<number[]>([0]);
  const [sort, setSort] = useState<"name" | "capacity" | "availability">("name");

  const filtered = useMemo(() => {
    if (!resources) return null;
    let list = resources.filter((r) => {
      const q = search.toLowerCase();
      if (q && !r.name.toLowerCase().includes(q) && !(r.location || "").toLowerCase().includes(q)) return false;
      if (type !== "all" && r.type !== type) return false;
      if (statusFilter === "available" && r.status !== "available") return false;
      if (statusFilter === "booked" && r.status === "available") return false;
      if (r.capacity < capRange[0]) return false;
      return true;
    });
    if (sort === "name") list = list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "capacity") list = list.sort((a, b) => b.capacity - a.capacity);
    if (sort === "availability") list = list.sort((a, b) => Number(b.status === "available") - Number(a.status === "available"));
    return list;
  }, [resources, search, type, statusFilter, capRange, sort]);

  if (!ready) return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-56 w-full" />)}
        </div>
      </div>
    </AppLayout>
  );

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">Browse Resources</h1>
          <p className="mt-1 text-muted-foreground">Find a classroom, lab, hall, or piece of equipment.</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          {/* Filters */}
          <aside className="space-y-4">
            <Card className="p-4 shadow-card">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input className="pl-9" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            </Card>

            <Card className="space-y-4 p-4 shadow-card">
              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Type</div>
                <div className="flex flex-wrap gap-2">
                  {TYPES.map((t) => (
                    <button
                      key={t}
                      onClick={() => setType(t)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                        type === t ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted",
                      )}
                    >
                      {t === "all" ? "All" : TYPE_LABEL[t]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</div>
                <div className="flex gap-2">
                  {["all", "available", "booked"].map((s) => (
                    <button
                      key={s}
                      onClick={() => setStatusFilter(s as any)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-colors capitalize",
                        statusFilter === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted",
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <span>Min capacity</span>
                  <span className="text-foreground">{capRange[0]}</span>
                </div>
                <Slider min={0} max={200} step={10} value={capRange} onValueChange={setCapRange} />
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Sort by</div>
                <Select value={sort} onValueChange={(v) => setSort(v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name">Name</SelectItem>
                    <SelectItem value="capacity">Capacity</SelectItem>
                    <SelectItem value="availability">Availability</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </Card>
          </aside>

          {/* Cards */}
          <section>
            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-56 w-full" />)}
              </div>
            ) : filtered.length === 0 ? (
              <Card className="p-12 text-center text-muted-foreground">No resources match your filters.</Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.map((r) => {
                  const Icon = TYPE_ICON[r.type];
                  const available = r.status === "available";
                  return (
                    <Card key={r.id} className="group overflow-hidden border-border/60 shadow-card transition-all hover:-translate-y-1 hover:shadow-elegant">
                      <div className="relative h-32 overflow-hidden bg-hero-gradient">
                        <div className="absolute inset-0 flex items-center justify-center opacity-40">
                          <Icon className="h-20 w-20 text-primary-foreground" />
                        </div>
                        <Badge className={cn("absolute right-3 top-3 border", STATUS_STYLE[r.status])}>
                          {r.status}
                        </Badge>
                      </div>
                      <div className="space-y-3 p-4">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-semibold leading-tight">{r.name}</h3>
                          </div>
                          <Badge variant="outline" className="mt-1 text-[10px]">{TYPE_LABEL[r.type]}</Badge>
                        </div>
                        <div className="space-y-1 text-xs text-muted-foreground">
                          {r.location && <div className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {r.location}</div>}
                          <div className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> Capacity {r.capacity || "N/A"}</div>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {r.amenities.slice(0, 3).map((a) => (
                            <Badge key={a} variant="secondary" className="text-[10px] font-normal">{a}</Badge>
                          ))}
                          {r.amenities.length > 3 && <Badge variant="secondary" className="text-[10px]">+{r.amenities.length - 3}</Badge>}
                        </div>
                        <div className="flex gap-2 pt-1">
                          <Button asChild variant="outline" size="sm" className="flex-1">
                            <Link to="/resources/$id" params={{ id: r.id }}>Details</Link>
                          </Button>
                          <Button asChild size="sm" className="flex-1 bg-hero-gradient hover:opacity-90" disabled={!available}>
                            <Link to={user ? "/book/$resourceId" : "/login"} params={{ resourceId: r.id }}>
                              {available ? "Book" : "Unavailable"}
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
