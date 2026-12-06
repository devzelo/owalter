import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarCheck, Phone } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import type { ImageSlot } from "@/lib/data/images";
import { MediaFrame } from "./MediaFrame";
import { Reveal } from "./Reveal";
import { Headline } from "./Section";
import { telHref } from "@owalter/contracts";
import { getPractice } from "@/lib/content/practice";

/**
 * The last section of every public page (docs/design/MASTER.md §4.11): a
 * brand-dark card on a white band, Book and Call on the left and a photo
 * fading in from the right (on top on phones).
 */
export async function ClosingCta({
  light = "Let's beat pain and get you back to",
  strong = "your best",
  body = "Relieving your pain is my priority. Book an evaluation, or call and talk it through first.",
  slot = "cta",
  tone = "white",
  actions,
  note,
}: {
  light?: string;
  strong?: string;
  body?: string;
  slot?: ImageSlot;
  /** The band around the card: white, or cream after a white section. */
  tone?: "white" | "cream";
  /** Buttons in place of Book and Call (pills), for pages aimed at therapists. */
  actions?: ReactNode;
  /** The small line under the buttons; hours and "Create a patient account" by default. */
  note?: ReactNode;
}) {
  const practice = await getPractice();
  return (
    <section className={tone === "cream" ? "bg-cream-100 py-16 sm:py-24" : "bg-white py-16 sm:py-24"}>
      <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
        <Reveal>
          <div className="relative isolate overflow-hidden rounded-[2rem] bg-blue-950 text-white">
            <div className="relative h-56 sm:h-72 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[62%]">
              <MediaFrame slot={slot} ratio="" parallax={0.1} rounded="rounded-none" className="h-full" />
              <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-blue-950 via-blue-950/20 to-transparent lg:bg-gradient-to-r lg:from-blue-950 lg:via-blue-950/40 lg:via-35% lg:to-transparent" />
            </div>
            <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-flame-500/20 blur-3xl" />
            <div className="relative max-w-xl p-8 sm:p-12 lg:px-16 lg:py-20">
              <Headline light={light} strong={strong} tone="white" />
              <p className="mt-5 text-[1.0625rem] leading-relaxed text-blue-100">{body}</p>
              <div className="mt-9 flex flex-wrap gap-3">
                {actions ?? (
                  <>
                    <Button href="/#book" size="lg" pill>
                      <CalendarCheck size={18} aria-hidden />
                      Book an evaluation
                    </Button>
                    <Button href={telHref(practice.phone)} variant="outline" size="lg" pill>
                      <Phone size={17} aria-hidden />
                      {practice.phone}
                    </Button>
                  </>
                )}
              </div>
              <p className="mt-6 text-sm text-blue-100">
                {note ?? (
                  <>
                    {practice.hoursShort} ·{" "}
                    <Link href="/signup" className="font-semibold text-white underline underline-offset-2">
                      Create a patient account
                    </Link>
                  </>
                )}
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
