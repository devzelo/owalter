"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";

/** Shown while portal data is on its way from the API. */
export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <p role="status" className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-ink-500">
      <Loader2 size={16} className="animate-spin" aria-hidden />
      {label}
    </p>
  );
}

/** Shown when portal data couldn't load, with a way to try again. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
      <p role="alert" className="max-w-sm text-sm leading-relaxed text-ink-600">
        {message}
      </p>
      <Button variant="outline" size="md" onClick={onRetry}>
        <RefreshCw size={15} aria-hidden />
        Try again
      </Button>
    </div>
  );
}
