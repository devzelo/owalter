"use client";

import { useEffect } from "react";
import { Home, Phone, RefreshCw } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { StatusScreen } from "@/components/marketing/StatusScreen";
import { telHref } from "@owalter/contracts";
import { usePractice } from "@/components/practice/PracticeProvider";

/**
 * Any render error below the root layout lands here instead of Next's bare
 * crash page. The message stays generic: error details can carry patient data.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const practice = usePractice();
  useEffect(() => {
    console.error(error.digest ? `Render error ${error.digest}` : "Render error");
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col">
      <StatusScreen
        logo
        title="Something went wrong"
        body={
          <>
            This page hit a problem. Try again, or start from the home page. If it keeps happening, call the practice
            at {practice.phone}.
          </>
        }
        actions={
          <>
            <Button onClick={reset} size="lg" pill>
              <RefreshCw size={16} aria-hidden />
              Try again
            </Button>
            <Button href="/" variant="outline" size="lg" pill>
              <Home size={16} aria-hidden />
              Home
            </Button>
            <Button href={telHref(practice.phone)} variant="outline" size="lg" pill>
              <Phone size={16} aria-hidden />
              Call
            </Button>
          </>
        }
      />
    </div>
  );
}
