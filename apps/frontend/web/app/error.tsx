"use client";

import { useEffect } from "react";
import { Home, Phone, RefreshCw } from "lucide-react";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { Button } from "@owalter/ui/components/Button";
import { PRACTICE } from "@/lib/data/site";

/**
 * Any render error below the root layout lands here instead of Next's bare
 * crash page. The message stays generic: error details can carry patient data.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error.digest ? `Render error ${error.digest}` : "Render error");
  }, [error]);

  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-ink-50/60 px-6 text-center"
    >
      <LogoMark className="h-12 w-auto" idSuffix="-error" />
      <h1 className="font-display text-2xl font-extrabold">Something went wrong</h1>
      <p className="max-w-md text-[0.9375rem] leading-relaxed text-ink-600">
        This page hit a problem. Try again, or start from the home page. If it keeps happening,
        call the practice at {PRACTICE.phone}.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={reset} size="md">
          <RefreshCw size={16} aria-hidden />
          Try again
        </Button>
        <Button href="/" variant="outline" size="md">
          <Home size={16} aria-hidden />
          Home
        </Button>
        <Button href={PRACTICE.phoneHref} variant="ghost" size="md">
          <Phone size={16} aria-hidden />
          Call
        </Button>
      </div>
    </main>
  );
}
