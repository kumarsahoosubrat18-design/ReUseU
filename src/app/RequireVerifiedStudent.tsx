import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { StatusNotice } from "../components";
import { useSupabaseSession } from "../hooks/useSupabaseSession";
import { isBackendConfigured } from "../services/auth.service";
import { getMyProfile } from "../services/profiles.service";

type AccessState =
  | { status: "loading" }
  | { status: "allowed"; role: string }
  | { status: "unverified" }
  | { status: "error"; message: string };

export function RequireVerifiedStudent({
  children,
  requireAdmin = false,
}: {
  children?: ReactNode;
  requireAdmin?: boolean;
}) {
  const { session, loading, error: sessionError } = useSupabaseSession();
  const location = useLocation();
  const [access, setAccess] = useState<AccessState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    if (!session || loading || sessionError) {
      setAccess({ status: "loading" });
      return () => { active = false; };
    }

    void getMyProfile().then((profile) => {
      if (!active) return;
      if (!session.user.email_confirmed_at || profile.verification_status !== "verified") {
        setAccess({ status: "unverified" });
        return;
      }
      setAccess({ status: "allowed", role: profile.role });
    }).catch((error: unknown) => {
      if (!active) return;
      setAccess({
        status: "error",
        message: error instanceof Error ? error.message : "The student profile could not be checked.",
      });
    });

    return () => { active = false; };
  }, [session, loading, sessionError]);

  if (!isBackendConfigured()) {
    return (
      <main className="page-frame container">
        <StatusNotice tone="warning">
          Supabase is not configured. Protected student features are unavailable until the backend is connected.
        </StatusNotice>
        <p><Link to="/login">Go to sign in</Link> or review the <Link to="/register">registration page</Link>.</p>
      </main>
    );
  }

  if (loading) {
    return <main className="page-frame container"><p role="status">Checking your student session…</p></main>;
  }

  if (sessionError) {
    return <main className="page-frame container"><StatusNotice tone="warning">{sessionError.message}</StatusNotice></main>;
  }

  if (!session) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  if (access.status === "loading") {
    return <main className="page-frame container"><p role="status">Checking your student session…</p></main>;
  }

  if (access.status === "unverified") {
    return <Navigate to="/verify" replace state={{ email: session.user.email ?? "" }} />;
  }

  if (access.status === "error") {
    return <main className="page-frame container"><StatusNotice tone="warning">{access.message}</StatusNotice></main>;
  }

  if (requireAdmin && access.role !== "admin") {
    return <main className="page-frame container"><StatusNotice tone="warning">Administrator access is required for this page.</StatusNotice></main>;
  }

  return <>{children ?? <Outlet />}</>;
}
