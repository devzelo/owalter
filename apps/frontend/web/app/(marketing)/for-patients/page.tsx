import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  Dumbbell,
  Hand,
  LayoutDashboard,
  MessageSquare,
  Route,
  Smartphone,
  Video,
} from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { GoogleReviewsBadge } from "@/components/marketing/GoogleReviews";
import { PageHero } from "@/components/marketing/PageHero";
import { Reveal } from "@/components/marketing/Reveal";
import { ReviewSpotlight } from "@/components/marketing/ReviewSpotlight";
import { Eyebrow, Headline, Section } from "@/components/marketing/Section";
import { StepTimeline } from "@/components/marketing/StepTimeline";
import { api } from "@/lib/api";
import { getTestimonials } from "@/lib/content/site-lists";
import { PRACTICE } from "@/lib/data/site";

export const metadata: Metadata = {
  alternates: { canonical: "/for-patients" },
  title: "For Patients",
  description: `What to expect as a patient of ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} — how appointments work, and what the Owalter patient portal gives you between visits.`,
  openGraph: {
    images: OG_IMAGES,
    title: "For Patients · Owalter",
    description: "How appointments work, and what the patient portal gives you between visits.",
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

/** Working today on real data; the rest are marked "On the way" in live mode. */
const LIVE_PORTAL = new Set(["Appointments"]);

const JOURNEY = [
  {
    icon: <CalendarCheck size={26} aria-hidden />,
    title: "Book a time",
    body: "Request a time on the website, or call the practice. In the clinic, at home, or by video where it's offered.",
  },
  {
    icon: <ClipboardCheck size={26} aria-hidden />,
    title: "Evaluation",
    body: "A thorough assessment to establish what is actually causing your pain, before any treatment starts.",
  },
  {
    icon: <Hand size={26} aria-hidden />,
    title: "Treatment that fits",
    body: "Gentle manual therapy to restore mobility and release tension, then targeted exercise to rebuild strength, towards measurable, personalized targets.",
  },
  {
    icon: <Route size={26} aria-hidden />,
    title: "A path you can keep",
    body: "A clear, easy-to-follow plan for self-maintenance, so you know how to look after the progress once treatment ends.",
  },
];

export default async function ForPatientsPage() {
  const reviews = await getTestimonials();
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
            <Button href="/#book" size="lg" pill>
              <CalendarCheck size={18} aria-hidden />
              Book an evaluation
            </Button>
            <Button href={api ? "/signup" : "/patient"} variant="outline" size="lg" pill>
              <Smartphone size={18} aria-hidden />
              {api ? "Create a patient account" : "Tour the patient portal"}
            </Button>
          </>
        }
      />

      {/* =============================== THE JOURNEY =============================== */}
      <Section>
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <Reveal className="lg:sticky lg:top-36 lg:self-start">
            <Eyebrow>What to expect</Eyebrow>
            <Headline light="Care that treats you" strong="as one person" className="mt-5" />
            <p className="mt-5 max-w-md text-[1.0625rem] leading-relaxed text-ink-600">
              No guesswork and no printed handout: you always know what is happening and why, from the first call to
              the day you no longer need us.
            </p>
            <Button href="/#book" size="lg" pill className="mt-8">
              <CalendarCheck size={18} aria-hidden />
              Book an evaluation
            </Button>
          </Reveal>
          <StepTimeline steps={JOURNEY} />
        </div>
      </Section>

      {/* ================================= PORTAL ================================= */}
      <Section tone="cream">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal className="max-w-2xl">
            <Headline light="Your program," strong="between visits" />
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
              The web version of the Owalter app. Everything your care needs, in one place.
              {api && " Appointments work today; the other tools are on the way, and marked as such."}
            </p>
          </Reveal>
          <Reveal delay={80} className="flex flex-col items-start gap-2">
            {api ? (
              <>
                <Button href="/signup" size="lg" pill>
                  Create your account
                  <ArrowRight size={18} aria-hidden />
                </Button>
                <p className="text-sm text-ink-600">
                  Already registered?{" "}
                  <Link href="/login?portal=patient" className="font-semibold text-blue-600 underline underline-offset-2">
                    Log in
                  </Link>
                </p>
              </>
            ) : (
              <>
                <Button href="/patient" size="lg" pill>
                  Open the portal demo
                  <ArrowRight size={18} aria-hidden />
                </Button>
                <p className="text-sm text-ink-600">A working demonstration with sample data, no sign-in required.</p>
              </>
            )}
          </Reveal>
        </div>

        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PORTAL.map((p, i) => (
            <Reveal as="li" key={p.name} delay={(i % 3) * 70}>
              <div className="group h-full rounded-[1.75rem] border border-ink-100 bg-white p-7 transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-1 hover:border-flame-200 hover:shadow-[var(--shadow-lift)] motion-reduce:hover:translate-y-0">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-flame-50 text-flame-600 transition-colors duration-300 group-hover:bg-flame-550 group-hover:text-white">
                    <p.icon size={21} aria-hidden />
                  </span>
                  {api && (
                    <span
                      className={
                        LIVE_PORTAL.has(p.name)
                          ? "rounded-full bg-mint-50 px-2.5 py-1 text-xs font-semibold text-mint-700"
                          : "rounded-full bg-ink-50 px-2.5 py-1 text-xs font-semibold text-ink-600"
                      }
                    >
                      {LIVE_PORTAL.has(p.name) ? "Available now" : "On the way"}
                    </span>
                  )}
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-ink-900">{p.name}</h3>
                <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-ink-600">{p.body}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </Section>

      {/* ================================= REVIEWS ================================= */}
      {reviews.length > 0 && (
        <Section tone="dark">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal>
              <Headline light="In their" strong="own words" tone="white" />
            </Reveal>
            <Reveal delay={80} className="flex flex-wrap items-center gap-4">
              <GoogleReviewsBadge tone="dark" />
              <Link href="/reviews" className="inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-bold text-white underline-offset-4 hover:underline">
                All reviews
                <ArrowRight size={17} aria-hidden />
              </Link>
            </Reveal>
          </div>
          <div className="mt-12">
            <ReviewSpotlight reviews={reviews} />
          </div>
        </Section>
      )}

      <ClosingCta light="Ready to" strong="get started?" />
    </>
  );
}
