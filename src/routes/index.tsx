import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Building2, CalendarCheck, ShieldCheck, BarChart3,
  ArrowRight, QrCode, Tv2, ListOrdered, ChevronRight,
  GraduationCap, Zap, Users, Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AppLayout } from "@/components/layout";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CampusIQ – Smart Campus Resource Management" },
      { name: "description", content: "Book classrooms, labs, and equipment instantly with conflict detection and real-time analytics." },
    ],
  }),
  component: Landing,
});

function Landing() {
  const [stats, setStats] = useState({ resources: 0, bookings: 0, utilization: 0 });

  useEffect(() => {
    (async () => {
      const [{ count: rCount }, { data: bookings }] = await Promise.all([
        supabase.from("resources").select("*", { count: "exact", head: true }),
        supabase.from("bookings").select("start_time, end_time, status").in("status", ["approved", "pending"]),
      ]);
      const totalHours = (bookings || []).reduce((acc, b) => {
        return acc + (new Date(b.end_time).getTime() - new Date(b.start_time).getTime()) / 3_600_000;
      }, 0);
      const cap = (rCount || 1) * 12 * 30;
      setStats({
        resources: rCount || 0,
        bookings: (bookings || []).length,
        utilization: Math.min(100, Math.round((totalHours / cap) * 100)),
      });
    })();
  }, []);

  return (
    <AppLayout>
      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        {/* Background blobs */}
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-40 left-1/2 h-[600px] w-[600px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
          <div className="absolute top-20 right-0 h-[400px] w-[400px] rounded-full bg-primary-glow/10 blur-3xl" />
        </div>

        <div className="container mx-auto px-4 pt-20 pb-16 md:pt-28 md:pb-24">
          <div className="mx-auto max-w-4xl text-center">

            {/* Pill badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/8 px-4 py-1.5 text-xs font-semibold text-primary">
              <Zap className="h-3 w-3" />
              Smart resource optimization for campuses
            </div>

            {/* Headline */}
            <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl md:text-6xl lg:text-7xl">
              Book campus resources{" "}
              <span className="relative">
                <span className="bg-hero-gradient bg-clip-text text-transparent">
                  in seconds
                </span>
                <span className="absolute -bottom-1 left-0 right-0 h-0.5 bg-hero-gradient opacity-40 rounded-full" />
              </span>
            </h1>

            {/* Subheading */}
            <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg md:text-xl leading-relaxed">
              CampusIQ detects booking conflicts in real time, suggests the next
              best slot, and keeps your campus running at peak utilization.
            </p>

            {/* CTA buttons */}
            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg"
                className="bg-hero-gradient shadow-elegant hover:opacity-90 text-primary-foreground px-8 h-12 text-base font-semibold">
                <Link to="/login">
                  Get started free <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline"
                className="h-12 px-8 text-base font-semibold">
                <Link to="/resources">
                  Browse resources
                </Link>
              </Button>
            </div>

            {/* Trust line */}
            <p className="mt-5 text-xs text-muted-foreground">
              No credit card required · First account becomes admin automatically
            </p>
          </div>

          {/* ── Stats bar ─────────────────────────────────────────────── */}
          <div className="mx-auto mt-16 grid max-w-2xl grid-cols-3 gap-px overflow-hidden rounded-2xl border border-border/60 bg-border/60 shadow-card">
            {[
              { label: "Resources", value: stats.resources, icon: Building2 },
              { label: "Active Bookings", value: stats.bookings, icon: CalendarCheck },
              { label: "Utilization", value: `${stats.utilization}%`, icon: BarChart3 },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="flex flex-col items-center gap-1 bg-card px-4 py-5 text-center">
                <Icon className="h-4 w-4 text-primary mb-1" />
                <div className="text-2xl font-bold text-foreground md:text-3xl">{value}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features grid ─────────────────────────────────────────────── */}
      <section className="container mx-auto px-4 py-20">
        <div className="mb-14 text-center">
          <Badge variant="outline" className="mb-4 border-primary/30 text-primary">Features</Badge>
          <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Everything your campus needs
          </h2>
          <p className="mt-3 text-muted-foreground">
            Built for students, faculty, and administrators.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title}
                className={cn(
                  "group relative rounded-2xl border border-border/60 bg-card p-6 shadow-card",
                  "transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-elegant",
                  f.highlight && "border-primary/20 bg-primary/5",
                )}
              >
                <div className={cn(
                  "mb-4 flex h-11 w-11 items-center justify-center rounded-xl",
                  f.highlight ? "bg-hero-gradient text-primary-foreground" : "bg-primary/10 text-primary",
                )}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-foreground">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                {f.highlight && (
                  <Badge className="mt-3 bg-primary/15 text-primary border-primary/20 text-[10px]">
                    New
                  </Badge>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── How it works ──────────────────────────────────────────────── */}
      <section className="border-t border-border/60 bg-muted/30">
        <div className="container mx-auto px-4 py-20">
          <div className="mb-14 text-center">
            <Badge variant="outline" className="mb-4 border-primary/30 text-primary">How it works</Badge>
            <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              Book a room in 3 steps
            </h2>
          </div>

          <div className="mx-auto grid max-w-3xl gap-6 md:grid-cols-3">
            {[
              { step: "1", title: "Browse resources", desc: "Find classrooms, labs, seminar halls, or equipment filtered by type, capacity, and availability.", icon: Building2 },
              { step: "2", title: "Pick a time slot", desc: "Choose your time — conflicts are detected instantly and alternate slots are suggested automatically.", icon: Clock },
              { step: "3", title: "Check in with QR", desc: "Once approved, scan your unique QR code at the room to confirm your arrival.", icon: QrCode },
            ].map(({ step, title, desc, icon: Icon }) => (
              <div key={step} className="relative flex flex-col items-center text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-hero-gradient shadow-elegant text-primary-foreground">
                  <Icon className="h-6 w-6" />
                </div>
                <div className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                  {step}
                </div>
                <h3 className="text-base font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA banner ────────────────────────────────────────────────── */}
      <section className="container mx-auto px-4 py-20">
        <div className="relative overflow-hidden rounded-3xl bg-hero-gradient p-10 text-center shadow-elegant">
          <div className="pointer-events-none absolute inset-0 opacity-20 [background-image:radial-gradient(circle_at_30%_50%,white,transparent_60%)]" />
          <GraduationCap className="mx-auto mb-4 h-10 w-10 text-primary-foreground/80" />
          <h2 className="text-2xl font-bold text-primary-foreground md:text-3xl">
            Ready to optimise your campus?
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-primary-foreground/80">
            Register now — the first account automatically becomes the admin.
          </p>
          <Button asChild size="lg"
            className="mt-8 bg-background text-foreground hover:bg-background/90 font-semibold px-8 h-12">
            <Link to="/login">
              Create your account <ChevronRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────────────────── */}
      <footer className="border-t border-border/60 bg-card">
        <div className="container mx-auto flex flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-hero-gradient">
              <GraduationCap className="h-3.5 w-3.5 text-primary-foreground" />
            </div>
            <span className="font-semibold text-foreground">CampusIQ</span>
          </div>
          <span>© {new Date().getFullYear()} CampusIQ · Smart Resource Optimization Platform</span>
          <div className="flex items-center gap-4">
            <Link to="/resources" className="hover:text-foreground transition-colors">Resources</Link>
            <Link to="/board" className="hover:text-foreground transition-colors">Live Board</Link>
            <Link to="/login" className="hover:text-foreground transition-colors">Sign in</Link>
          </div>
        </div>
      </footer>
    </AppLayout>
  );
}

const features = [
  {
    icon: Building2,
    title: "Resource Catalogue",
    desc: "Classrooms, labs, seminar halls, and equipment — all in one place with live availability status.",
    highlight: false,
  },
  {
    icon: CalendarCheck,
    title: "Smart Booking",
    desc: "Self-service booking with capacity checks, approval workflows, and instant conflict detection.",
    highlight: false,
  },
  {
    icon: ShieldCheck,
    title: "Conflict Detection",
    desc: "Overlapping bookings are caught instantly. Three alternate time slots are suggested automatically.",
    highlight: false,
  },
  {
    icon: QrCode,
    title: "QR Check-in",
    desc: "Every approved booking gets a unique QR code. Scan at the room to confirm your arrival.",
    highlight: true,
  },
  {
    icon: Tv2,
    title: "Live Room Board",
    desc: "Real-time display of every room's status — occupied, free, or starting soon. Perfect for screens outside rooms.",
    highlight: true,
  },
  {
    icon: ListOrdered,
    title: "Waitlist & Auto-book",
    desc: "Join the waitlist when a slot is taken. You're automatically booked when someone cancels.",
    highlight: true,
  },
  {
    icon: BarChart3,
    title: "Analytics & Insights",
    desc: "Utilization rates, peak hours, top resources — all in real time for smarter decisions.",
    highlight: false,
  },
  {
    icon: Users,
    title: "Role-based Access",
    desc: "Admins manage resources and approve bookings. Users book and track their own requests.",
    highlight: false,
  },
  {
    icon: Zap,
    title: "Instant Updates",
    desc: "Supabase Realtime keeps every page live — no refresh needed to see the latest status.",
    highlight: false,
  },
];
