import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Phone,
  LayoutDashboard,
  CalendarDays,
  MessageSquare,
  Video,
  Dumbbell,
  Bell,
  CheckCircle2,
  Quote,
  Smartphone,
} from "lucide-react";
import { PageHero } from "@/components/marketing/PageHero";
import { Button } from "@owalter/ui/components/Button";
import { Badge } from "@owalter/ui/components/Badge";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Reveal, SectionLabel } from "@/components/marketing/Reveal";
import { api } from "@/lib/api";
import { PRACTICE, TESTIMONIALS, APPROACH } from "@/lib/data/site";

export const metadata: Metadata = {
  title: "For Patients",
  description: `What to expect as a patient of ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} — how appointments work, and what the Owalter patient portal gives you between visits.`,
  openGraph: {
    title: "For Patients · Owalter",
    description:
      "How appointments work, and what the patient portal gives you between visits.",
    type: "website",
  },
};

const PORTAL = [
  { icon: LayoutDashboard, name: "Dashboard", body: "Your next appointment, recent activity and how the week is going, in one view." },
  { icon: CalendarDays, name: "Appointments", body: "Upcoming, completed and cancelled sessions with everything attached to each one." },
  { icon: Dumbbell, name: "Exercises", body: "The routine assigned to you, with instructions, and a tick-box as you work through it." },
  { icon: MessageSquare, name: "Messages", body: "Ask a question between visits without waiting for the next appointment." },
  { icon: Video, name: "Video consultation", body: "A waiting room and device check, so a remote review starts on time." },
  { icon: Bell, name: "Notifications", body: "Reminders before each session and a nudge when something is due." },
];

export default function ForPatientsPage() {
  return (
    <>
      <PageHero
        image="session-assessment"
        imageRatio="4/5"
        label="For patients"
        title="One-to-one care,"
        highlight="and support in between"
        body={`${PRACTICE.subTagline} Here is what to expect from your first call to the day you no longer need us.`}
        actions={
          <>
            <Button href="/#book" size="lg">
              <CalendarCheck size={18} />
              Book an evaluation
            </Button>
            <Button href="/patient" variant="blue" size="lg">
              <Smartphone size={18} />
              Tour the patient portal
            </Button>
          </>
        }
      />

      {/* What to expect */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>What to expect</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              Care that treats you as one person
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-5 sm:grid-cols-2">
            {APPROACH.map((a, i) => (
              <Reveal key={a.title} delay={(i % 2) * 80}>
                <div className="flex h-full gap-4 rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 hover:-translate-y-1.5 hover:border-flame-200 hover:shadow-[var(--shadow-lift)]">
                  <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-flame-500" />
                  <div className="min-w-0">
                    <h3 className="text-[1.0625rem] font-bold">{a.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-500">
                      {a.body}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Portal */}
      <section className="bg-cream-100 py-20 sm:py-24">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>The patient portal</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              Your program, between visits
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-500">
              The web version of the Owalter app. Everything your care needs, in
              one place.
            </p>
          </Reveal>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PORTAL.map((p, i) => (
              <Reveal key={p.name} delay={(i % 3) * 60}>
                <div className="group h-full rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-flame-50 text-flame-600 transition-colors group-hover:bg-flame-500 group-hover:text-white">
                    <p.icon size={21} />
                  </span>
                  <h3 className="mt-5 text-[1.0625rem] font-bold">{p.name}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-500">
                    {p.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={200} className="mt-12 text-center">
            {api ? (
              <>
                <Button href="/signup" size="lg">
                  Create your account
                  <ArrowRight size={18} />
                </Button>
                <p className="mt-3 text-xs text-ink-400">
                  Already registered?{" "}
                  <Link href="/login?portal=patient" className="font-semibold text-flame-600 hover:underline">
                    Log in
                  </Link>
                </p>
              </>
            ) : (
              <>
                <Button href="/patient" size="lg">
                  Open the portal demo
                  <ArrowRight size={18} />
                </Button>
                <p className="mt-3 text-xs text-ink-400">
                  A working frontend demonstration with sample data — no sign-in
                  required.
                </p>
              </>
            )}
          </Reveal>
        </div>
      </section>

      {/* Testimonial */}
      <section className="bg-ink-900 py-20 text-white sm:py-24">
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <Reveal>
            <Quote size={36} className="mx-auto text-flame-400" />
            <blockquote
              lang={TESTIMONIALS[0].language}
              className="mt-7 font-display text-xl leading-[1.5] font-bold text-balance text-white sm:text-[1.6rem]"
            >
              {TESTIMONIALS[0].quote}
            </blockquote>
            {TESTIMONIALS[0].translation && (
              <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink-300 italic">
                {TESTIMONIALS[0].translation}
              </p>
            )}
            <div className="mt-8 flex items-center justify-center gap-3">
              <Avatar name={TESTIMONIALS[0].name} size="md" />
              <div className="text-left">
                <p className="text-sm font-bold text-white">
                  {TESTIMONIALS[0].name}
                </p>
                <p className="text-xs text-ink-300">Patient</p>
              </div>
            </div>
            <Button href="/reviews" variant="primary" size="lg" className="mt-9">
              All reviews
              <ArrowRight size={17} />
            </Button>
          </Reveal>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <Reveal>
            <h2 className="font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              Ready to get started?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-ink-500">
              {PRACTICE.contactPromise}
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Button href="/#book" size="lg">
                <CalendarCheck size={18} />
                Book an evaluation
              </Button>
              <Button href={PRACTICE.phoneHref} variant="outline" size="lg">
                <Phone size={17} />
                {PRACTICE.phone}
              </Button>
            </div>
            <p className="mt-6 text-sm text-ink-500">
              New here?{" "}
              <Link
                href="/signup"
                className="font-bold text-flame-600 underline underline-offset-2 pointer-coarse:py-3"
              >
                Create a patient account
              </Link>
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
