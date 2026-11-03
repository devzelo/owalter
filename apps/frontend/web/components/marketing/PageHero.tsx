import type { ReactNode } from "react";
import { Reveal, SectionLabel } from "./Reveal";

export function PageHero({
  label,
  title,
  highlight,
  body,
  actions,
}: {
  label: string;
  title: string;
  highlight?: string;
  body: string;
  actions?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-mesh-warm">
      <div className="pointer-events-none absolute -top-40 -right-32 h-[24rem] w-[24rem] animate-[var(--animate-blob)] rounded-full bg-flame-200/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 -left-32 h-[22rem] w-[22rem] animate-[var(--animate-blob)] rounded-full bg-blue-200/25 blur-3xl [animation-delay:-7s]" />
      <div className="relative mx-auto max-w-[84rem] px-5 py-20 text-center sm:px-8 sm:py-24">
        <Reveal>
          <SectionLabel>{label}</SectionLabel>
        </Reveal>
        <Reveal delay={80}>
          <h1 className="mx-auto mt-6 max-w-4xl font-display text-[2.25rem] leading-[1.08] font-extrabold tracking-[-0.03em] text-balance sm:text-[3.1rem]">
            {title}{" "}
            {highlight && <span className="text-gradient-brand">{highlight}</span>}
          </h1>
        </Reveal>
        <Reveal delay={140}>
          <p className="mx-auto mt-6 max-w-2xl text-[1.0625rem] leading-relaxed text-ink-500">
            {body}
          </p>
        </Reveal>
        {actions && (
          <Reveal delay={200}>
            <div className="mt-9 flex flex-wrap justify-center gap-3">{actions}</div>
          </Reveal>
        )}
      </div>
    </section>
  );
}
