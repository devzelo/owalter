"use client";

import { CloudOff, RefreshCw } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";

/**
 * Shown while portal data is on its way from the API: placeholder rows in the
 * shape of a list (docs/plan §4.6), so the page doesn't jump when data lands.
 * Screen readers hear the label; the shapes are decoration.
 */
export function LoadingState({ label = "Loading…", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div role="status" className="space-y-3 px-5 py-6 sm:px-6">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden className="flex items-center gap-4 rounded-2xl border border-ink-100 p-4">
          <span className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-ink-100 motion-reduce:animate-none" />
          <span className="flex-1 space-y-2.5">
            <span className="block h-3 w-2/5 animate-pulse rounded-full bg-ink-100 motion-reduce:animate-none" />
            <span className="block h-3 w-3/5 animate-pulse rounded-full bg-ink-100/70 motion-reduce:animate-none" />
          </span>
        </div>
      ))}
    </div>
  );
}

/** Shown when portal data couldn't load, with a way to try again. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-8 ring-rose-50/50">
        <CloudOff size={22} aria-hidden />
      </span>
      <p role="alert" className="max-w-sm text-sm leading-relaxed text-ink-700">
        {message}
      </p>
      <Button variant="outline" size="md" pill onClick={onRetry}>
        <RefreshCw size={15} aria-hidden />
        Try again
      </Button>
    </div>
  );
}
