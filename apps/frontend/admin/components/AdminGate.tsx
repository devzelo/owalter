"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import type { SessionUser } from "@owalter/contracts";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { Button } from "@owalter/ui/components/Button";
import { useToast } from "@owalter/ui/components/Toast";
import { useIdleTimeout } from "@owalter/ui/lib/idle";
import { api } from "@/lib/api";
import { BRAND } from "@owalter/contracts";

export type AdminSession = { user: SessionUser | null; signOut?: () => Promise<void> };

const AdminSessionContext = createContext<AdminSession>({ user: null });

/** The signed-in admin; null only in a build with no API. */
export function useAdminSession() {
  return useContext(AdminSessionContext);
}

const RECHECK_AFTER_MS = 60_000;

/** Matches the API's default admin idle timeout (ADMIN_SESSION_IDLE_MINUTES). */
const IDLE_SIGN_OUT_MS = 15 * 60_000;

/**
 * Nothing in the admin portal renders until the API confirms an admin
 * session (password + authenticator). Without an API it shows the scaffold.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  if (!api) return <>{children}</>;
  return <LiveAdminGate>{children}</LiveAdminGate>;
}

type GateState = { kind: "checking" } | { kind: "error" } | { kind: "ready"; user: SessionUser };

function LiveAdminGate({ children }: { children: ReactNode }) {
  const client = api!;
  const router = useRouter();
  const { toast } = useToast();
  const [state, setState] = useState<GateState>({ kind: "checking" });
  const lastCheck = useRef(0);
  const started = useRef(false);

  const check = useCallback(
    async (initial: boolean) => {
      lastCheck.current = Date.now();
      try {
        const res = await client.adminMe();
        if (!res) {
          router.replace(initial ? "/login" : "/login?expired=1");
          return;
        }
        setState({ kind: "ready", user: res.user });
      } catch {
        if (initial) setState({ kind: "error" });
      }
    },
    [client, router],
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void check(true);
  }, [check]);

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
      await client.adminLogout();
    } catch (err) {
      // Only a 401 proves the session is gone; otherwise it may still be valid.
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

  // Activity in any admin tab counts (they share one session). The admin screens make no
  // background requests, so while someone works (writing an article) the session is kept
  // alive here; otherwise the API's 15-minute window could end it before they save (QA F4, F5).
  useIdleTimeout(
    state.kind === "ready",
    IDLE_SIGN_OUT_MS,
    () => {
      void client.adminLogout().catch(() => undefined);
      router.replace("/login?expired=1");
    },
    { share: "owalter:admin-activity", keepAlive: { everyMs: 4 * 60_000, ping: () => void client.adminMe().catch(() => undefined) } },
  );

  if (state.kind === "ready") {
    return (
      <AdminSessionContext.Provider value={{ user: state.user, signOut }}>{children}</AdminSessionContext.Provider>
    );
  }

  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-cream-50 px-6 text-center"
    >
      <LogoMark className="h-12 w-auto" idSuffix="-admin-gate" />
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
