"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { Button } from "@owalter/ui/components/Button";

/** Generic on purpose: error details can carry account data. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error.digest ? `Render error ${error.digest}` : "Render error");
  }, [error]);

  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-ink-50 px-6 text-center"
    >
      <LogoMark className="h-12 w-auto" idSuffix="-admin-error" />
      <h1 className="font-display text-2xl font-extrabold">Something went wrong</h1>
      <p className="max-w-sm text-sm leading-relaxed text-ink-600">
        This page hit a problem. Try again; if it keeps happening, sign out and back in.
      </p>
      <Button onClick={reset} size="md">
        <RefreshCw size={16} aria-hidden />
        Try again
      </Button>
    </main>
  );
}
