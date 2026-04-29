import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  GraduationCap, LogOut, User as UserIcon, LayoutDashboard, Calendar,
  BarChart3, AlertTriangle, Building2, Menu, X, Home, BookOpen,
  Tv2, ListOrdered, ChevronRight, Sun, Moon,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { cn } from "@/lib/utils";

const userNav = [
  { to: "/" as const, label: "Home", icon: Home },
  { to: "/resources" as const, label: "Resources", icon: Building2 },
  { to: "/board" as const, label: "Live Board", icon: Tv2 },
  { to: "/my-bookings" as const, label: "My Bookings", icon: BookOpen },
  { to: "/waitlist" as const, label: "Waitlist", icon: ListOrdered },
];

const adminNav = [
  { to: "/dashboard" as const, label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/resources" as const, label: "Resources", icon: Building2 },
  { to: "/admin/bookings" as const, label: "Bookings", icon: Calendar },
  { to: "/admin/analytics" as const, label: "Analytics", icon: BarChart3 },
  { to: "/admin/conflicts" as const, label: "Conflicts", icon: AlertTriangle },
];

// Bottom nav items for mobile (most important 4)
const bottomNav = [
  { to: "/" as const, label: "Home", icon: Home },
  { to: "/resources" as const, label: "Resources", icon: Building2 },
  { to: "/board" as const, label: "Board", icon: Tv2 },
  { to: "/my-bookings" as const, label: "Bookings", icon: BookOpen },
];

export function AppHeader() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });

  const initials = (profile?.full_name || profile?.email || "U")
    .split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();

  const handleSignOut = async () => {
    await signOut();
    setDrawerOpen(false);
    navigate({ to: "/" });
  };

  return (
    <>
      {/* ── Top bar ─────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 w-full border-b border-border/50 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">

          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-hero-gradient glow-primary">
              <GraduationCap className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-base font-bold tracking-tight">CampusIQ</span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden items-center gap-0.5 md:flex">
            {userNav.map(({ to, label }) => {
              const active = path === to;
              return (
                <Link key={to} to={to}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-accent text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                  )}
                >
                  {label}
                </Link>
              );
            })}
            {isAdmin && (
              <Link to="/dashboard"
                className={cn(
                  "ml-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  path.startsWith("/dashboard") || path.startsWith("/admin")
                    ? "bg-accent text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                )}
              >
                Admin
              </Link>
            )}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2">
            {/* Theme toggle */}
            <button
              onClick={toggle}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <button
                onClick={() => setDrawerOpen(true)}
                className="flex items-center gap-2 rounded-full border border-border/60 bg-card px-2 py-1 text-sm hover:border-primary/40 transition-colors"
              >
                <Avatar className="h-6 w-6">
                  <AvatarFallback className="bg-primary text-primary-foreground text-[10px] font-bold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden text-xs font-medium sm:block">
                  {profile?.full_name?.split(" ")[0] || "Account"}
                </span>
                <ChevronRight className="h-3 w-3 text-muted-foreground" />
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/login" })}>
                  Sign in
                </Button>
                <Button size="sm" className="bg-hero-gradient hover:opacity-90 text-primary-foreground"
                  onClick={() => navigate({ to: "/login" })}>
                  Get started
                </Button>
              </div>
            )}

            {/* Mobile menu button */}
            <button
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted md:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* ── Side Drawer ──────────────────────────────────────────────────── */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />

          {/* Drawer panel */}
          <div className="relative ml-auto flex h-full w-72 flex-col bg-card shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border/50 px-4 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-hero-gradient">
                  <GraduationCap className="h-4 w-4 text-primary-foreground" />
                </div>
                <span className="font-bold">CampusIQ</span>
              </div>
              <button onClick={() => setDrawerOpen(false)} className="rounded-md p-1 hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* User info */}
            {user && (
              <div className="border-b border-border/50 px-4 py-3">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="bg-primary text-primary-foreground font-bold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{profile?.full_name || "User"}</div>
                    <div className="truncate text-xs text-muted-foreground">{profile?.email}</div>
                  </div>
                  {isAdmin && (
                    <Badge className="ml-auto shrink-0 bg-primary/15 text-primary border-primary/20 text-[10px]">
                      Admin
                    </Badge>
                  )}
                </div>
              </div>
            )}

            {/* Nav links */}
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
              <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Navigation
              </div>
              {userNav.map(({ to, label, icon: Icon }) => {
                const active = path === to;
                return (
                  <Link key={to} to={to} onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      active ? "bg-accent text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </Link>
                );
              })}

              {isAdmin && (
                <>
                  <Separator className="my-3" />
                  <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Admin
                  </div>
                  {adminNav.map(({ to, label, icon: Icon }) => {
                    const active = path === to || (to !== "/dashboard" && path.startsWith(to));
                    return (
                      <Link key={to} to={to} onClick={() => setDrawerOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                          active ? "bg-accent text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        {label}
                      </Link>
                    );
                  })}
                </>
              )}
            </nav>

            {/* Footer */}
            <div className="border-t border-border/50 px-3 py-3 space-y-0.5">
              {/* Theme toggle in drawer */}
              <button
                onClick={toggle}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {theme === "dark" ? "Light mode" : "Dark mode"}
              </button>
              {user ? (
                <button
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              ) : (
                <Link to="/login" onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <UserIcon className="h-4 w-4" />
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Bottom nav (mobile only) ─────────────────────────────────────── */}
      {user && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-border/50 bg-background/95 backdrop-blur-md md:hidden">
          <div className="grid grid-cols-4">
            {bottomNav.map(({ to, label, icon: Icon }) => {
              const active = path === to;
              return (
                <Link key={to} to={to}
                  className={cn(
                    "flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <Icon className={cn("h-5 w-5", active && "drop-shadow-[0_0_6px_var(--color-primary)]")} />
                  {label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}

export function AdminSidebar() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <aside className="hidden w-56 shrink-0 border-r border-border/50 bg-sidebar md:block">
      <nav className="sticky top-14 flex flex-col gap-0.5 p-3">
        <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          Admin Panel
        </div>
        {adminNav.map(({ to, label, icon: Icon }) => {
          const active = path === to || (to !== "/dashboard" && path.startsWith(to));
          return (
            <Link key={to} to={to}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-accent text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export function AppLayout({ children, withSidebar = false }: {
  children: React.ReactNode;
  withSidebar?: boolean;
}) {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      {withSidebar ? (
        <div className="flex flex-1">
          <AdminSidebar />
          <main className="flex-1 min-w-0 bg-background pb-16 md:pb-0">{children}</main>
        </div>
      ) : (
        <main className="flex-1 pb-16 md:pb-0">{children}</main>
      )}
    </div>
  );
}
