"use client";

import { useEffect, useRef } from "react";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;
const CHECK_EVERY_MS = 15_000;
/** How often a tab tells the others it's in use (a timestamp, nothing else). */
const SHARE_EVERY_MS = 5_000;

const readShared = (key: string) => {
  try {
    return Number(window.localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
};
const writeShared = (key: string, at: number) => {
  try {
    window.localStorage.setItem(key, String(at));
  } catch {
    // Storage blocked: each tab then times out on its own, as before.
  }
};

/**
 * Calls `onIdle` once after `timeoutMs` with no interaction while `active`.
 * Hidden-tab time counts too: the check runs again as soon as the tab is shown.
 *
 * `share`: a key that tabs of the same portal share, so activity in any of
 * them counts for all (QA F5). The session is shared by every tab, so an idle
 * tab mustn't sign out a busy one. Only a timestamp is stored.
 *
 * `keepAlive`: while someone is active, calls `ping` every `everyMs`. The
 * server's idle window moves only on requests, so a screen that sends none
 * while someone types (an article being written) would otherwise find the
 * session gone when they save (QA F4).
 */
export function useIdleTimeout(
  active: boolean,
  timeoutMs: number,
  onIdle: () => void,
  options: { share?: string; keepAlive?: { everyMs: number; ping: () => void } } = {},
) {
  const lastActivity = useRef(Date.now());
  const fired = useRef(false);
  const callback = useRef(onIdle);
  callback.current = onIdle;
  const ping = useRef(options.keepAlive?.ping);
  ping.current = options.keepAlive?.ping;
  const { share } = options;
  const keepAliveMs = options.keepAlive?.everyMs ?? 0;

  useEffect(() => {
    if (!active) return;
    const now = Date.now();
    lastActivity.current = now;
    fired.current = false;
    let lastShared = 0;
    let lastPing = now;
    if (share) writeShared(share, now);

    /** The latest activity in this tab or, when shared, any other. */
    const latest = () => (share ? Math.max(lastActivity.current, readShared(share)) : lastActivity.current);

    const touch = () => {
      const at = Date.now();
      lastActivity.current = at;
      if (share && at - lastShared >= SHARE_EVERY_MS) {
        lastShared = at;
        writeShared(share, at);
      }
    };
    const check = () => {
      const at = Date.now();
      const last = latest();
      if (!fired.current && at - last >= timeoutMs) {
        fired.current = true;
        callback.current();
        return;
      }
      // Activity since the last ping: keep the server session alive too.
      if (keepAliveMs && at - lastPing >= keepAliveMs && last > lastPing) {
        lastPing = at;
        ping.current?.();
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    for (const e of ACTIVITY_EVENTS) window.addEventListener(e, touch, { passive: true });
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    return () => {
      for (const e of ACTIVITY_EVENTS) window.removeEventListener(e, touch);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [active, timeoutMs, share, keepAliveMs]);
}
