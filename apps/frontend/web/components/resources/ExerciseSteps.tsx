import { Package, Repeat } from "lucide-react";
import { Reveal } from "@/components/marketing/Reveal";

export type ExerciseStep = { n: number; name: string; sets: string; equipment: string; summary: string };

/**
 * A routine done in order: numbered cards joined by a line through their
 * numbers, each with what you need and how many.
 */
export function ExerciseSteps({ steps }: { steps: ExerciseStep[] }) {
  return (
    <ol className="relative space-y-4">
      {/* Behind the cards, so it shows in the gaps, joining one number to the next. */}
      <span aria-hidden className="absolute top-10 bottom-10 left-[2.75rem] w-0.5 -translate-x-1/2 rounded-full bg-gradient-to-b from-flame-300 via-blue-200 to-blue-100 sm:left-[3.25rem]" />
      {steps.map((e, i) => (
        <Reveal as="li" key={e.name} delay={i * 70} className="relative">
          <div className="group flex gap-5 rounded-[1.75rem] border border-ink-100 bg-white p-5 transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-flame-100 hover:shadow-[var(--shadow-lift)] motion-reduce:hover:translate-y-0 sm:p-7">
            <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-flame-550 font-display text-lg font-bold text-white ring-8 ring-white">
              {e.n}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-xl font-bold text-ink-900">{e.name}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-600">{e.summary}</p>
              <ul className="mt-4 flex flex-wrap gap-2 text-[0.8125rem] font-semibold">
                <li className="inline-flex items-center gap-1.5 rounded-full bg-cream-100 px-3 py-1.5 text-ink-800">
                  <Repeat size={14} aria-hidden className="text-flame-600" />
                  <span className="sr-only">Sets: </span>
                  {e.sets}
                </li>
                <li className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-ink-800">
                  <Package size={14} aria-hidden className="text-blue-600" />
                  <span className="sr-only">Equipment: </span>
                  {e.equipment}
                </li>
              </ul>
            </div>
          </div>
        </Reveal>
      ))}
    </ol>
  );
}
