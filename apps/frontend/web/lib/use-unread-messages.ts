"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

const CHANGED = "owalter:messages";
const POLL_MS = 60_000;

/** Tells the menu badge to count again, e.g. after a thread is opened. */
export const messagesChanged = () => window.dispatchEvent(new Event(CHANGED));

/**
 * Unread messages, for the menu badge (plan §6.4). A bare count, polled each
 * minute while the tab is in view, on focus and on every screen change.
 */
export function useUnreadMessages(enabled: boolean) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  const count = useCallback(async () => {
    if (!enabled || !api) return;
    try {
      setUnread((await api.messagesUnread()).unread);
    } catch {
      // A missed count is harmless: the next one catches up.
    }
  }, [enabled]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void count();
    };
    const timer = window.setInterval(onVisible, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(CHANGED, onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(CHANGED, onVisible);
    };
  }, [count]);

  useEffect(() => {
    void count();
  }, [count, pathname]);

  return unread;
}
