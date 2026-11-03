import { Fragment } from "react";

/** Four-point star used as the separator: drawn, not an emoji or a glyph. */
function Spark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-flame-500 sm:h-8 sm:w-8">
      <path fill="currentColor" d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0Z" />
    </svg>
  );
}

/**
 * A slow band of words (docs/design/MASTER.md §4.4). The list is drawn twice
 * so the loop is seamless; the copy is hidden from screen readers, which get
 * the list once. Pauses under the pointer; stands still for anyone who
 * prefers reduced motion.
 */
export function Marquee({ items, label }: { items: string[]; label: string }) {
  const row = (hidden: boolean) => (
    <div aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-8 pr-8 sm:gap-12 sm:pr-12">
      {items.map((item) => (
        <Fragment key={item}>
          <span className="font-display text-[2.25rem] leading-none font-light whitespace-nowrap text-blue-900/80 sm:text-[3.5rem]">
            {item}
          </span>
          <Spark />
        </Fragment>
      ))}
    </div>
  );

  return (
    <section aria-label={label} className="overflow-hidden border-y border-ink-100 bg-white py-8 sm:py-10">
      <div className="flex w-max animate-[var(--animate-marquee)] hover:[animation-play-state:paused] motion-reduce:animate-none">
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}
