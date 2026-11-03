"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Appointment } from "@owalter/contracts";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";

/**
 * The viewer's appointments: everything upcoming plus the most recent
 * history, with older history fetched a page at a time on request. All
 * soonest first, like the API. In demo mode nothing loads.
 */
export function useAppointments() {
  const live = useApi(api?.appointments ?? null);
  const [older, setOlder] = useState<Appointment[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);

  // A fresh first page (after any change) starts the history over.
  useEffect(() => {
    setOlder([]);
    setCursor(live.data?.olderCursor ?? null);
  }, [live.data]);

  /** Fetches the next page of history. Throws on failure, for the caller to report. */
  const loadOlder = useCallback(async () => {
    if (!api || !cursor) return;
    setLoadingOlder(true);
    try {
      const next = await api.appointments({ before: cursor });
      setOlder((prev) => [...next.appointments, ...prev]);
      setCursor(next.olderCursor);
    } finally {
      setLoadingOlder(false);
    }
  }, [cursor]);

  const appointments = useMemo(() => {
    const first = live.data?.appointments ?? [];
    const loaded = new Set(first.map((a) => a.id));
    return [...older.filter((a) => !loaded.has(a.id)), ...first];
  }, [live.data, older]);

  return { ...live, appointments, hasOlder: cursor !== null, loadOlder, loadingOlder };
}
