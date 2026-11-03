"use client";

import { useEffect, useRef } from "react";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;
const CHECK_EVERY_MS = 15_000;

/**
 * Calls `onIdle` once after `timeoutMs` with no interaction while `active`.
 * Hidden-tab time counts too: the check runs again as soon as the tab is shown.
 */
export function useIdleTimeout(active: boolean, timeoutMs: number, onIdle: () => void) {
  const lastActivity = useRef(Date.now());
  const fired = useRef(false);
  const callback = useRef(onIdle);
  callback.current = onIdle;

  useEffect(() => {
    if (!active) return;
    lastActivity.current = Date.now();
    fired.current = false;

    const touch = () => {
      lastActivity.current = Date.now();
    };
    const check = () => {
      if (!fired.current && Date.now() - lastActivity.current >= timeoutMs) {
        fired.current = true;
        callback.current();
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
  }, [active, timeoutMs]);
}
