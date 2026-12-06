"use client";

import { ArrowLeft, Hammer, Phone } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { telHref } from "@owalter/contracts";
import { usePractice } from "@/components/practice/PracticeProvider";

/**
 * Shown in live mode in place of a portal screen that isn't connected to real
 * data yet. Signed-in people never see a sample record or a pretend action;
 * each screen replaces this as it's built.
 */
export function ComingSoon({
  feature,
  role,
}: {
  feature: string;
  role: "patient" | "therapist";
}) {
  const practice = usePractice();
  return (
    <Card className="mx-auto mt-4 max-w-2xl">
      <div className="flex flex-col items-center px-6 py-14 text-center sm:px-10">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-ink-100 text-ink-500">
          <Hammer size={26} aria-hidden />
        </span>
        <h1 className="mt-5 font-display text-2xl font-bold text-balance">
          {/* Menu labels like "Messages" and "Reports" are plural */}
          {feature} {feature.endsWith("s") ? "are" : "is"} coming soon
        </h1>
        <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-ink-600">
          {role === "patient"
            ? "We're still building this part of your portal. Your appointments are ready to use now. For anything about your care in the meantime, call the practice."
            : "We're still building this part of the portal. Your appointments, hours and profile are ready to use now."}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button href={`/${role}`} variant="outline" size="md">
            <ArrowLeft size={16} aria-hidden />
            Back to dashboard
          </Button>
          {role === "patient" && (
            <Button href={telHref(practice.phone)} size="md">
              <Phone size={16} aria-hidden />
              Call {practice.phone}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
