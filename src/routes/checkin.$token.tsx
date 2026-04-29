/**
 * /checkin/:token  — QR code check-in page
 *
 * The user scans the QR code on their booking confirmation.
 * This page verifies the token, checks the booking is active,
 * and marks checked_in_at in the database.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, QrCode, MapPin, Calendar, Clock } from "lucide-react";
import { format } from "date-fns";
import { AppLayout } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { TYPE_ICON, TYPE_LABEL } from "@/lib/resource-types";

export const Route = createFileRoute("/checkin/$token")({
  head: () => ({ meta: [{ title: "Check In – CampusIQ" }] }),
  component: CheckInPage,
});

type State = "loading" | "success" | "already" | "invalid" | "expired" | "not_approved";

interface BookingInfo {
  id: string;
  purpose: string;
  start_time: string;
  end_time: string;
  checked_in_at: string | null;
  status: string;
  user_name: string | null;
  resource: { name: string; type: string; location: string | null } | null;
}

function CheckInPage() {
  const { token } = Route.useParams();
  const [state, setState] = useState<State>("loading");
  const [booking, setBooking] = useState<BookingInfo | null>(null);

  useEffect(() => {
    (async () => {
      // Look up booking by check_in_token
      const { data, error } = await (supabase as any)
        .from("bookings")
        .select("id, purpose, start_time, end_time, checked_in_at, status, user_name, resource:resources(name, type, location)")
        .eq("check_in_token", token)
        .maybeSingle();

      if (error || !data) { setState("invalid"); return; }

      setBooking(data as BookingInfo);

      if (data.checked_in_at) { setState("already"); return; }
      if (data.status !== "approved") { setState("not_approved"); return; }

      // Check booking window: allow check-in from 15 min before start to end time
      const now = new Date();
      const start = new Date(data.start_time);
      const end = new Date(data.end_time);
      const windowOpen = new Date(start.getTime() - 15 * 60 * 1000);

      if (now > end) { setState("expired"); return; }
      if (now < windowOpen) { setState("invalid"); return; }

      // Mark check-in
      const { error: updateErr } = await (supabase as any)
        .from("bookings")
        .update({ checked_in_at: now.toISOString() })
        .eq("id", data.id);

      if (updateErr) { setState("invalid"); return; }
      setState("success");
    })();
  }, [token]);

  return (
    <AppLayout>
      <div className="flex min-h-[80vh] items-center justify-center px-4">
        <div className="w-full max-w-md">
          {state === "loading" && (
            <Card className="p-10 text-center shadow-elegant">
              <QrCode className="mx-auto mb-4 h-12 w-12 animate-pulse text-primary" />
              <p className="text-muted-foreground">Verifying your check-in…</p>
            </Card>
          )}

          {state === "success" && booking && (
            <Card className="overflow-hidden shadow-elegant">
              <div className="bg-hero-gradient p-6 text-center text-primary-foreground">
                <CheckCircle2 className="mx-auto mb-2 h-14 w-14" />
                <h1 className="text-2xl font-bold">Checked In!</h1>
                <p className="mt-1 text-sm opacity-90">Welcome — your booking is confirmed.</p>
              </div>
              <div className="space-y-3 p-6">
                <BookingDetail booking={booking} />
                <Button asChild className="w-full bg-hero-gradient mt-2">
                  <Link to="/my-bookings">View My Bookings</Link>
                </Button>
              </div>
            </Card>
          )}

          {state === "already" && booking && (
            <Card className="overflow-hidden shadow-elegant">
              <div className="bg-success/15 p-6 text-center">
                <CheckCircle2 className="mx-auto mb-2 h-14 w-14 text-success" />
                <h1 className="text-2xl font-bold text-success">Already Checked In</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Checked in at {format(new Date(booking.checked_in_at!), "h:mm a")}
                </p>
              </div>
              <div className="space-y-3 p-6">
                <BookingDetail booking={booking} />
              </div>
            </Card>
          )}

          {state === "not_approved" && (
            <Card className="p-10 text-center shadow-elegant">
              <XCircle className="mx-auto mb-4 h-12 w-12 text-warning" />
              <h2 className="text-xl font-bold">Booking Not Approved Yet</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Your booking is still pending admin approval. Check back after it's approved.
              </p>
              <Button asChild variant="outline" className="mt-6">
                <Link to="/my-bookings">My Bookings</Link>
              </Button>
            </Card>
          )}

          {state === "expired" && (
            <Card className="p-10 text-center shadow-elegant">
              <XCircle className="mx-auto mb-4 h-12 w-12 text-destructive" />
              <h2 className="text-xl font-bold">Booking Expired</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                This booking's time slot has already passed.
              </p>
              <Button asChild variant="outline" className="mt-6">
                <Link to="/resources">Book Again</Link>
              </Button>
            </Card>
          )}

          {state === "invalid" && (
            <Card className="p-10 text-center shadow-elegant">
              <XCircle className="mx-auto mb-4 h-12 w-12 text-destructive" />
              <h2 className="text-xl font-bold">Invalid QR Code</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                This QR code is not valid or check-in window hasn't opened yet
                (opens 15 minutes before start time).
              </p>
              <Button asChild variant="outline" className="mt-6">
                <Link to="/">Go Home</Link>
              </Button>
            </Card>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

function BookingDetail({ booking }: { booking: BookingInfo }) {
  const resource = booking.resource;
  const Icon = resource ? TYPE_ICON[resource.type as keyof typeof TYPE_ICON] : QrCode;
  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-4 text-sm">
      <div className="flex items-center gap-2 font-semibold">
        <Icon className="h-4 w-4 text-primary" />
        {resource?.name}
        {resource && <Badge variant="outline" className="text-[10px]">{TYPE_LABEL[resource.type as keyof typeof TYPE_LABEL]}</Badge>}
      </div>
      <div className="text-muted-foreground">{booking.purpose}</div>
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5" />
          {format(new Date(booking.start_time), "EEE MMM d")}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          {format(new Date(booking.start_time), "h:mm a")} – {format(new Date(booking.end_time), "h:mm a")}
        </span>
        {resource?.location && (
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" /> {resource.location}
          </span>
        )}
      </div>
    </div>
  );
}
