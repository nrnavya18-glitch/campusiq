import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, AlertCircle, Calendar, Clock, Users, FileText, QrCode, ListOrdered } from "lucide-react";
import { format, parseISO, isAfter, isBefore } from "date-fns";
import { toast } from "sonner";
import { z } from "zod";
import { QRCodeSVG } from "qrcode.react";
import { AppLayout } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { TYPE_ICON, TYPE_LABEL, type Resource } from "@/lib/resource-types";
import { useAuth } from "@/lib/auth-context";
import { checkConflict, suggestAlternateSlots, formatSlot, type BookingSlot } from "@/lib/conflict";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/book/$resourceId")({
  head: () => ({ meta: [{ title: "New booking – CampusIQ" }] }),
  component: BookPage,
});

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Returns the current datetime as a string suitable for the min attribute of datetime-local inputs */
function nowLocalInput() {
  return toLocalInput(new Date());
}

function BookPage() {
  const { resourceId } = Route.useParams();
  const navigate = useNavigate();
  const { user, profile, loading } = useAuth();
  const [resource, setResource] = useState<Resource | null>(null);
  const [purpose, setPurpose] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [attendees, setAttendees] = useState<number>(1);
  const [notes, setNotes] = useState("");
  const [conflicts, setConflicts] = useState<BookingSlot[]>([]);
  const [suggestions, setSuggestions] = useState<{ start: Date; end: Date }[]>([]);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [checkInToken, setCheckInToken] = useState<string | null>(null);
  const [joiningWaitlist, setJoiningWaitlist] = useState(false);
  const [joinedWaitlist, setJoinedWaitlist] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [loading, user, navigate]);

  useEffect(() => {
    supabase.from("resources").select("*").eq("id", resourceId).maybeSingle().then(({ data }) => {
      if (data) setResource(data as Resource);
    });
    // default time: tomorrow 10:00 → 11:00
    const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(10, 0, 0, 0);
    const e = new Date(t); e.setHours(11, 0, 0, 0);
    setStart(toLocalInput(t));
    setEnd(toLocalInput(e));
  }, [resourceId]);

  useEffect(() => {
    if (!start || !end) return;
    const s = new Date(start), eDt = new Date(end);
    if (isNaN(s.getTime()) || isNaN(eDt.getTime()) || !isBefore(s, eDt)) {
      setConflicts([]); setSuggestions([]); return;
    }
    // Don't check conflicts for past dates — submit will block them anyway
    if (!isAfter(s, new Date())) {
      setConflicts([]); setSuggestions([]); return;
    }
    setChecking(true);
    checkConflict(resourceId, s, eDt)
      .then(async (cs) => {
        setConflicts(cs);
        if (cs.length > 0) {
          const sug = await suggestAlternateSlots(resourceId, s, eDt);
          setSuggestions(sug);
        } else {
          setSuggestions([]);
        }
      })
      .finally(() => setChecking(false));
  }, [resourceId, start, end]);

  const applySuggestion = (s: { start: Date; end: Date }) => {
    setStart(toLocalInput(s.start));
    setEnd(toLocalInput(s.end));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !resource) return;

    const schema = z.object({
      purpose: z.string().trim().min(3, "Purpose must be at least 3 characters").max(200),
      attendees: z.number().min(1).max(resource.capacity || 999, `Cannot exceed capacity (${resource.capacity})`),
    });
    const parsed = schema.safeParse({ purpose, attendees });
    if (!parsed.success) { toast.error(parsed.error.errors[0].message); return; }

    const s = new Date(start), eDt = new Date(end);
    if (!isBefore(s, eDt)) { toast.error("End time must be after start time"); return; }
    if (!isAfter(s, new Date())) { toast.error("Start time must be in the future"); return; }
    if (!isAfter(eDt, new Date())) { toast.error("End time must be in the future"); return; }
    if (conflicts.length > 0) { toast.error("Resolve conflicts before submitting"); return; }

    setSubmitting(true);
    const { data: inserted, error } = await supabase.from("bookings").insert({
      resource_id: resourceId,
      user_id: user.id,
      user_name: profile?.full_name || profile?.email || null,
      user_email: profile?.email || user.email || null,
      purpose,
      start_time: s.toISOString(),
      end_time: eDt.toISOString(),
      attendees,
      notes: notes || null,
      status: "pending",
    }).select("id").single();
    setSubmitting(false);
    if (error) { toast.error(error.message); return; }

    // Fetch the check_in_token separately (column added via migration)
    if (inserted?.id) {
      const { data: tokenRow } = await (supabase as any)
        .from("bookings")
        .select("check_in_token")
        .eq("id", inserted.id)
        .single();
      if (tokenRow?.check_in_token) setCheckInToken(tokenRow.check_in_token);
    }

    toast.success("Booking submitted!");
    setDone(true);
  };

  const handleJoinWaitlist = async () => {
    if (!user || !resource || !purpose || !start || !end) {
      toast.error("Please fill in purpose, start and end time first");
      return;
    }
    const s = new Date(start), eDt = new Date(end);
    setJoiningWaitlist(true);
    const { error } = await supabase.from("waitlist").insert({
      resource_id: resourceId,
      user_id: user.id,
      user_name: profile?.full_name || profile?.email || null,
      user_email: profile?.email || user.email || null,
      purpose,
      start_time: s.toISOString(),
      end_time: eDt.toISOString(),
      attendees,
      notes: notes || null,
    });
    setJoiningWaitlist(false);
    if (error) {
      if (error.code === "23505") toast.error("You're already on the waitlist for this slot");
      else toast.error(error.message);
      return;
    }
    toast.success("Added to waitlist! You'll be auto-booked when a slot opens.");
    setJoinedWaitlist(true);
  };

  if (!resource) return <AppLayout><div className="container p-12">Loading…</div></AppLayout>;

  if (done) {
    const Icon = TYPE_ICON[resource.type];
    const checkInUrl = checkInToken
      ? `${window.location.origin}/checkin/${checkInToken}`
      : null;
    return (
      <AppLayout>
        <div className="container mx-auto max-w-md px-4 py-16">
          <Card className="p-8 text-center shadow-elegant">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/15">
              <CheckCircle2 className="h-8 w-8 text-success" />
            </div>
            <h1 className="text-2xl font-bold">Booking submitted!</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your request for <span className="font-medium text-foreground">{resource.name}</span> is pending admin approval.
            </p>
            <div className="mt-4 rounded-lg border border-border bg-muted/30 p-3 text-left text-sm">
              <div className="flex items-center gap-2"><Icon className="h-4 w-4 text-primary" /> {resource.name}</div>
              <div className="mt-1 text-xs text-muted-foreground">{format(new Date(start), "EEE MMM d, h:mm a")} – {format(new Date(end), "h:mm a")}</div>
            </div>

            {/* QR Code */}
            {checkInUrl && (
              <div className="mt-6 space-y-2">
                <div className="flex items-center justify-center gap-2 text-sm font-semibold">
                  <QrCode className="h-4 w-4 text-primary" /> Check-in QR Code
                </div>
                <p className="text-xs text-muted-foreground">
                  Once approved, scan this at the room to check in.
                </p>
                <div className="flex justify-center rounded-xl border border-border bg-white p-4 shadow-card">
                  <QRCodeSVG
                    value={checkInUrl}
                    size={180}
                    level="M"
                    includeMargin={false}
                  />
                </div>
                <p className="text-[10px] text-muted-foreground break-all">{checkInUrl}</p>
              </div>
            )}

            <div className="mt-6 flex gap-2">
              <Button asChild variant="outline" className="flex-1"><Link to="/resources">More resources</Link></Button>
              <Button asChild className="flex-1 bg-hero-gradient"><Link to="/my-bookings">My Bookings</Link></Button>
            </div>
          </Card>
        </div>
      </AppLayout>
    );
  }

  const Icon = TYPE_ICON[resource.type];
  const now = new Date();
  const startDate = start ? new Date(start) : null;
  const endDate = end ? new Date(end) : null;
  const isPast = startDate ? !isAfter(startDate, now) : false;
  const noConflict = !checking && !isPast && conflicts.length === 0 && start && end && endDate && isAfter(endDate, now);

  return (
    <AppLayout>
      <div className="container mx-auto max-w-3xl px-4 py-8">
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link to="/resources/$id" params={{ id: resourceId }}><ArrowLeft className="mr-2 h-4 w-4" />Back</Link>
        </Button>

        <Card className="mb-4 flex items-center gap-4 p-4 shadow-card">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-hero-gradient">
            <Icon className="h-6 w-6 text-primary-foreground" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold">{resource.name}</h2>
              <Badge variant="outline">{TYPE_LABEL[resource.type]}</Badge>
            </div>
            <div className="text-xs text-muted-foreground">{resource.location} • Capacity {resource.capacity}</div>
          </div>
        </Card>

        <Card className="p-6 shadow-elegant">
          <h1 className="mb-1 text-2xl font-bold">New booking request</h1>
          <p className="mb-6 text-sm text-muted-foreground">Pick a time — we'll check for conflicts as you type.</p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground"><FileText className="h-3.5 w-3.5" />Purpose</Label>
              <Input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="e.g. ML Workshop" required maxLength={200} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground"><Calendar className="h-3.5 w-3.5" />Start</Label>
                <Input type="datetime-local" value={start} min={nowLocalInput()} onChange={(e) => setStart(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground"><Clock className="h-3.5 w-3.5" />End</Label>
                <Input type="datetime-local" value={end} min={start || nowLocalInput()} onChange={(e) => setEnd(e.target.value)} required />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground"><Users className="h-3.5 w-3.5" />Expected attendees</Label>
              <Input type="number" min={1} max={resource.capacity || 999} value={attendees} onChange={(e) => setAttendees(parseInt(e.target.value) || 1)} required />
              {resource.capacity > 0 && <p className="text-xs text-muted-foreground">Capacity: {resource.capacity}</p>}
            </div>

            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Additional notes</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything the admin should know?" rows={3} maxLength={500} />
            </div>

            {/* Conflict banner */}
            {checking && <div className="rounded-md border border-border bg-muted/40 px-4 py-2 text-sm text-muted-foreground">Checking availability…</div>}
            {isPast && (
              <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" /> Start time is in the past — please choose a future date and time.
              </div>
            )}
            {noConflict && (
              <div className="flex items-center gap-2 rounded-md border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
                <CheckCircle2 className="h-4 w-4" /> Slot available
              </div>
            )}
            {conflicts.length > 0 && (
              <div className="space-y-3 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
                <div className="flex items-center gap-2 font-medium text-destructive">
                  <AlertCircle className="h-4 w-4" /> Conflict detected with {conflicts.length} existing booking{conflicts.length > 1 ? "s" : ""}
                </div>
                <ul className="space-y-1 text-xs text-destructive/90">
                  {conflicts.map((c) => (
                    <li key={c.id}>• {c.purpose} — {format(parseISO(c.start_time), "MMM d, h:mm a")} – {format(parseISO(c.end_time), "h:mm a")}</li>
                  ))}
                </ul>
                {suggestions.length > 0 && (
                  <div className="border-t border-destructive/20 pt-3">
                    <div className="mb-2 text-xs font-semibold text-foreground">Try one of these instead:</div>
                    <div className="flex flex-wrap gap-2">
                      {suggestions.map((s, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => applySuggestion(s)}
                          className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium hover:border-primary hover:bg-primary/5"
                        >
                          {formatSlot(s.start, s.end)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {/* Waitlist option */}
                <div className="border-t border-destructive/20 pt-3">
                  {joinedWaitlist ? (
                    <div className="flex items-center gap-2 text-xs font-medium text-success">
                      <CheckCircle2 className="h-4 w-4" /> You're on the waitlist — we'll auto-book you if a slot opens!
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Can't find a free slot? Join the waitlist and get auto-booked when someone cancels.</p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="border-primary/40 text-primary hover:bg-primary/5"
                        onClick={handleJoinWaitlist}
                        disabled={joiningWaitlist}
                      >
                        <ListOrdered className="mr-2 h-4 w-4" />
                        {joiningWaitlist ? "Joining…" : "Join Waitlist for this slot"}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <Button type="submit" size="lg" className={cn("w-full", "bg-hero-gradient hover:opacity-90")} disabled={submitting || isPast || conflicts.length > 0 || checking}>
              {submitting ? "Submitting…" : "Submit booking request"}
            </Button>
          </form>
        </Card>
      </div>
    </AppLayout>
  );
}
