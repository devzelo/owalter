"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@owalter/api-client";

export function apiErrorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
}

/** A 401 mid-session means the session ended: back to sign-in, then back here. */
export function redirectIfSessionEnded(err: unknown) {
  if (!(err instanceof ApiError) || err.status !== 401) return false;
  const next = encodeURIComponent(window.location.pathname);
  window.location.assign(`/login?expired=1&next=${next}`);
  return true;
}

/**
 * Loads data from the API in the browser (patient data never goes through the
 * Next.js server). Pass `null` in demo mode: nothing loads, and the page shows
 * its sample data.
 */
export function useApi<T>(load: (() => Promise<T>) | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(load));
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(load);
  latest.current = load;

  const refresh = useCallback(async () => {
    if (!latest.current) return;
    try {
      setData(await latest.current());
      setError(null);
    } catch (err) {
      if (!redirectIfSessionEnded(err)) setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, loading, error, refresh };
}
