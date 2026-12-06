"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import type { SessionUser } from "@owalter/contracts";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { Button } from "@owalter/ui/components/Button";
import { useToast } from "@owalter/ui/components/Toast";
import { useIdleTimeout } from "@owalter/ui/lib/idle";
import { api } from "@/lib/api";
import { SessionContext, type PortalSession } from "@/lib/session";
import { BRAND } from "@owalter/contracts";

type PortalRole = "patient" | "therapist";

/** Re-check the session when the tab regains focus after this long. */
const RECHECK_AFTER_MS = 60_000;

/**
 * Leave the portal after this long with no interaction, even with the tab
 * open, so patient details don't stay on an unattended screen. Matches the
 * API's default portal idle timeout (SESSION_IDLE_MINUTES).
 */
const IDLE_SIGN_OUT_MS = 30 * 60_000;

/**
 * Guards a portal. In live mode nothing renders until the API confirms a
 * session for the right role: no sample screens flash before a redirect, and
 * no patient data is ever rendered by the Next.js server (BAA Schedule A).
 * In demo mode it renders straight through with no user.
 */
export function PortalGate({
  role,
  children,
}: {
  role: PortalRole;
  children: (session: PortalSession) => ReactNode;
}) {
  if (!api) {
    const demo: PortalSession = { user: null };
    return <SessionContext.Provider value={demo}>{children(demo)}</SessionContext.Provider>;
  }
  return <LiveGate role={role}>{children}</LiveGate>;
}

type GateState = { kind: "checking" } | { kind: "error" } | { kind: "ready"; user: SessionUser };

function LiveGate({
  role,
  children,
}: {
  role: PortalRole;
  children: (session: PortalSession) => ReactNode;
}) {
  const client = api!;
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const [state, setState] = useState<GateState>({ kind: "checking" });
  const lastCheck = useRef(0);
  const started = useRef(false);

  const check = useCallback(
    async (initial: boolean) => {
      lastCheck.current = Date.now();
      try {
        const res = await client.me();
        if (!res) {
          const params = new URLSearchParams({ next: pathname, portal: role });
          if (!initial) params.set("expired", "1");
          router.replace(`/login?${params}`);
          return;
        }
        if (res.user.role !== role) {
          router.replace(res.user.role === "therapist" ? "/therapist" : "/patient");
          return;
        }
        setState({ kind: "ready", user: res.user });
      } catch {
        if (initial) setState({ kind: "error" });
      }
    },
    [client, pathname, role, router],
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void check(true);
  }, [check]);

  // Coming back to the tab after a while: if the server ended the session
  // (idle timeout), leave the portal instead of showing stale screens.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastCheck.current > RECHECK_AFTER_MS) {
        void check(false);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [check]);

  const signOut = useCallback(async () => {
    try {
      await client.logout();
    } catch (err) {
      // A 401 means the session had already ended. Anything else means it may
      // still be valid, so say so rather than claiming the person is signed out.
      if (!(err instanceof ApiError && err.status === 401)) {
        toast({
          title: "You're still signed in",
          body: `We couldn't reach ${BRAND} to sign you out. Check your connection and try again, or close this browser window.`,
          tone: "warning",
        });
        return;
      }
    }
    router.replace("/login?signedout=1");
  }, [client, router, toast]);

  // Unattended screen: end the session (best effort) and leave the portal.
  // Activity in any tab counts (they share one session), and a busy screen that makes no
  // requests still keeps the session alive.
  useIdleTimeout(
    state.kind === "ready",
    IDLE_SIGN_OUT_MS,
    () => {
      void client.logout().catch(() => undefined);
      const params = new URLSearchParams({ next: pathname, portal: role, expired: "1" });
      router.replace(`/login?${params}`);
    },
    { share: "owalter:portal-activity", keepAlive: { everyMs: 5 * 60_000, ping: () => void client.me().catch(() => undefined) } },
  );

  const refresh = useCallback(() => check(false), [check]);

  if (state.kind === "ready") {
    const session: PortalSession = { user: state.user, signOut, refresh };
    return <SessionContext.Provider value={session}>{children(session)}</SessionContext.Provider>;
  }

  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-ink-50/60 px-6 text-center"
    >
      <LogoMark className="h-12 w-auto" idSuffix="-gate" />
      {state.kind === "error" ? (
        <>
          <p role="alert" className="max-w-sm text-sm leading-relaxed text-ink-600">
            We can&apos;t reach {BRAND} right now. Check your connection and try again.
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setState({ kind: "checking" });
              void check(true);
            }}
          >
            Try again
          </Button>
        </>
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm text-ink-500">
          <Loader2 size={16} className="animate-spin" aria-hidden />
          Checking your session…
        </p>
      )}
    </main>
  );
}
