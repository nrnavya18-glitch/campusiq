/**
 * Redirects unauthenticated users to /login.
 * Preserves the current path so the user is sent back after login.
 */
import { useEffect } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";

export function useRequireAuth() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/login", search: { redirect: pathname } });
    }
  }, [user, loading, navigate, pathname]);

  return { ready: !loading && !!user, loading };
}
