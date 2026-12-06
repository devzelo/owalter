import Link from "next/link";
import { CalendarCheck, Phone } from "lucide-react";
import { telHref } from "@owalter/contracts";
import { getPractice } from "@/lib/content/practice";

/**
 * Phones only: Call and Book stay one tap away on every public page
 * (docs/design/MASTER.md §4). The page gets bottom padding to match, so the
 * bar never covers the footer's last lines.
 */
export async function MobileActionBar() {
  const practice = await getPractice();
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgba(20,23,27,0.18)] backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-md gap-3">
        <a
          href={telHref(practice.phone)}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full border border-blue-200 text-[0.9375rem] font-bold text-blue-700"
        >
          <Phone size={17} aria-hidden />
          Call
        </a>
        <Link
          href="/#book"
          className="flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-full bg-flame-550 text-[0.9375rem] font-bold text-white"
        >
          <CalendarCheck size={17} aria-hidden />
          Book an evaluation
        </Link>
      </div>
    </div>
  );
}
