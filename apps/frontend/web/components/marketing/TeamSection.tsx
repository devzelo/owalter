"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { SERVICE_LABELS, type PublicBookingResponse } from "@owalter/contracts";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Button } from "@owalter/ui/components/Button";
import { api } from "@/lib/api";
import { cachedBookingInfo, loadBookingInfo } from "@/lib/public-booking";
import { Reveal } from "./Reveal";
import { Headline, Section } from "./Section";

type Therapist = PublicBookingResponse["therapists"][number];

/**
 * The practice's therapists, from the same list the booking widget uses. It
 * appears only once the practice has approved a second therapist: until then
 * the site is simply Dr. Walters' practice and this renders nothing.
 */
export function TeamSection({ tone = "white" }: { tone?: "white" | "cream" }) {
  const [team, setTeam] = useState<Therapist[]>([]);

  useEffect(() => {
    if (!api) return;
    let stale = false;
    const cached = cachedBookingInfo();
    if (cached) setTeam(cached.therapists);
    loadBookingInfo()
      .then((res) => {
        if (!stale) setTeam(res.therapists);
      })
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, []);

  if (team.length < 2) return null;

  return (
    <Section tone={tone} id="team">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <Reveal className="max-w-2xl">
          <Headline light="The practice's" strong="therapists" />
          <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
            Every therapist here works with the practice and is approved by it. Same approach, same one-to-one care.
          </p>
        </Reveal>
      </div>
      <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {team.map((t, i) => (
          <Reveal as="li" key={t.id} delay={(i % 3) * 70}>
            <div className="flex h-full flex-col rounded-[1.75rem] border border-ink-100 bg-white p-7 transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] motion-reduce:hover:translate-y-0">
              <div className="flex items-center gap-4">
                <Avatar name={t.name} size="lg" />
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-bold text-ink-900">{t.name}</h3>
                  {t.title && <p className="text-sm text-ink-600">{t.title}</p>}
                </div>
              </div>
              <ul className="mt-5 flex flex-1 flex-wrap content-start gap-2">
                {[...new Set(t.services.map((s) => s.type))].map((type) => (
                  <li key={type} className="rounded-full bg-cream-100 px-3 py-1 text-xs font-semibold text-ink-700">
                    {SERVICE_LABELS[type]}
                  </li>
                ))}
              </ul>
              <Button href={`/?with=${t.id}#book`} variant="outline" size="md" pill className="mt-6 self-start">
                Book with {t.name.split(" ").slice(0, 2).join(" ")}
                <ArrowRight size={16} aria-hidden />
              </Button>
            </div>
          </Reveal>
        ))}
      </ul>
    </Section>
  );
}
