import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { formatDay, formatTime } from "@/lib/appointments";
import type { BookingDraft } from "@/lib/booking-draft";

/** The time someone picked on the website, carried through sign-up so they can see it's not lost. */
export function BookingDraftSummary({ draft, note }: { draft: BookingDraft; note: string }) {
  const at = new Date(draft.startsAt);
  return (
    <div className="mt-6 flex items-start gap-3.5 rounded-2xl border border-flame-100 bg-flame-50/70 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-flame-550 text-white">
        <CalendarCheck size={18} aria-hidden />
      </span>
      <div className="min-w-0 text-[0.8125rem] leading-relaxed text-ink-700">
        <p className="font-display text-[0.9375rem] font-bold text-ink-900">
          {formatDay(at)} · {formatTime(at)}
        </p>
        <p>
          {draft.serviceLabel} with {draft.therapistName}
        </p>
        <p className="mt-1.5 text-ink-600">
          {note}{" "}
          <Link href="/#book" className="font-semibold text-flame-700 underline underline-offset-2">
            Change time
          </Link>
        </p>
      </div>
    </div>
  );
}
