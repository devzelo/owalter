import type { Metadata } from "next";
import {
  ArrowRight,
  CalendarCheck,
  Users,
  CalendarRange,
  ClipboardList,
  BarChart3,
  MessageSquare,
  Wallet,
  Info,
  Phone,
} from "lucide-react";
import { PageHero } from "@/components/marketing/PageHero";
import { Button } from "@owalter/ui/components/Button";
import { Reveal, SectionLabel } from "@/components/marketing/Reveal";
import { api } from "@/lib/api";
import { PRACTICE } from "@/lib/data/site";

export const metadata: Metadata = {
  title: "For Therapists",
  description:
    `The Owalter therapist portal — caseload, calendar, programs, messaging and practice reporting in one place.${api ? "" : " A frontend demonstration of the clinician-side tooling."}`,
  openGraph: {
    title: "For Therapists · Owalter",
    description:
      "The clinician side of Owalter: caseload, calendar, programs, messaging and reporting.",
    type: "website",
  },
};

const TOOLS = [
  { icon: Users, name: "Patients", body: "The full caseload with progress and adherence at a glance, and a flag when someone starts slipping." },
  { icon: CalendarRange, name: "Calendar", body: "Month, week and day views with session type, room and duration on every entry." },
  { icon: CalendarCheck, name: "Appointments", body: "Confirm or decline booking requests, propose new times and keep the day moving." },
  { icon: ClipboardList, name: "Programs", body: "Build a plan once, assign it to the patients who need it, and adjust loads per person." },
  { icon: MessageSquare, name: "Messages", body: "Patient threads attached to the episode of care rather than a general inbox." },
  { icon: BarChart3, name: "Reports", body: "Practice performance, outcome measures and retention, exportable for referrers." },
];

export default function ForTherapistsPage() {
  return (
    <>
      <PageHero
        image="session-core"
        imageRatio="4/3"
        label="For therapists"
        title="The clinician side"
        highlight="of Owalter"
        body="Caseload, calendar, programs, messaging and reporting — the tooling that keeps admin out of the treatment room."
        actions={
          <>
            <Button href={api ? "/login?portal=therapist" : "/therapist"} variant="magenta" size="lg">
              {api ? "Therapist log in" : "Open the therapist portal"}
              <ArrowRight size={18} />
            </Button>
            <Button href="/contact" variant="outline" size="lg">
              <Phone size={17} />
              Talk to the practice
            </Button>
          </>
        }
      />

      {/* Scope note — honest about what this is */}
      <section className="pt-4 pb-2">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <Reveal>
            <div className="flex gap-4 rounded-3xl border border-blue-100 bg-blue-50 p-6">
              <Info size={20} className="mt-0.5 shrink-0 text-blue-600" />
              <p className="text-sm leading-relaxed text-blue-900">
                Owalter is the practice of {PRACTICE.practitioner.name},{" "}
                {PRACTICE.practitioner.credential}.{" "}
                {api
                  ? "Therapists who work with the practice use this portal to manage booking requests, weekly hours, services and prices. The other tools below are on the way."
                  : "The therapist portal shown here is a working frontend demonstration built on sample data — it is the clinician-side tooling, not a directory of other providers."}
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Tools */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>The portal</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              Everything on one screen
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {TOOLS.map((t, i) => (
              <Reveal key={t.name} delay={(i % 3) * 60}>
                <div className="group h-full rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 hover:-translate-y-1.5 hover:border-magenta-200 hover:shadow-[var(--shadow-lift)]">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-magenta-50 text-magenta-600 transition-colors group-hover:bg-magenta-500 group-hover:text-white">
                    <t.icon size={21} />
                  </span>
                  <h3 className="mt-5 text-[1.0625rem] font-bold">{t.name}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-500">
                    {t.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-ink-900 py-20 text-white sm:py-24">
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <Reveal>
            <Wallet size={30} className="mx-auto text-magenta-300" />
            <h2 className="mt-6 font-display text-[2rem] leading-[1.12] font-extrabold text-balance text-white sm:text-[2.5rem]">
              {api ? "Work with the practice" : "See it working"}
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-ink-300">
              {api
                ? "Already have an account? Log in to manage your requests and hours. New to the practice? Create a therapist account and the practice will review it."
                : "The portal runs on sample data so you can click through every screen without an account."}
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Button href={api ? "/login?portal=therapist" : "/therapist"} variant="magenta" size="lg">
                {api ? "Therapist log in" : "Open the therapist portal"}
                <ArrowRight size={18} />
              </Button>
              <Button
                href={api ? "/signup" : "/patient"}
                variant="outline"
                size="lg"
                className="border-white/25 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
              >
                {api ? "Create an account" : "Patient portal"}
              </Button>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
