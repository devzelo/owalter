import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CalendarRange,
  ClipboardList,
  MessageSquare,
  Phone,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { PageHero } from "@/components/marketing/PageHero";
import { Reveal } from "@/components/marketing/Reveal";
import { Eyebrow, Headline, Section } from "@/components/marketing/Section";
import { StepTimeline } from "@/components/marketing/StepTimeline";
import { api } from "@/lib/api";
import { PRACTICE } from "@/lib/data/site";
import { getPageText } from "@/lib/content/pages";
import { BRAND, telHref } from "@owalter/contracts";
import { getPractice } from "@/lib/content/practice";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getPageText("for-therapists");
  return {
    alternates: { canonical: "/for-therapists" },
    title: text["seo.title"],
    description: `${text["seo.description"]}${api ? "" : " A frontend demonstration of the clinician-side tooling."}`,
    openGraph: {
      images: OG_IMAGES,
      title: `${text["seo.title"]} · ${BRAND}`,
      description:
        `The clinician side of ${BRAND}: caseload, calendar, programs, messaging and reporting.`,
      type: "website",
    },
  };
}

const TOOLS = [
  { icon: Users, name: "Patients", body: "The full caseload with progress and adherence at a glance, and a flag when someone starts slipping." },
  { icon: CalendarRange, name: "Calendar", body: "Month, week and day views with session type, room and duration on every entry." },
  { icon: CalendarCheck, name: "Appointments", body: "Confirm or decline booking requests, propose new times and keep the day moving." },
  { icon: ClipboardList, name: "Programs", body: "Build a plan once, assign it to the patients who need it, and adjust loads per person." },
  { icon: MessageSquare, name: "Messages", body: "Patient threads attached to the episode of care rather than a general inbox." },
  { icon: BarChart3, name: "Reports", body: "Practice performance, outcome measures and retention, exportable for referrers." },
];

/** Working today on real data; the rest are marked "On the way" in live mode. */
const LIVE_TOOLS = new Set(["Appointments"]);

const JOIN_STEPS = [
  {
    icon: <UserPlus size={26} aria-hidden />,
    title: "Create a therapist account",
    body: "Your name, discipline and professional registration number, then confirm your email with the code we send.",
  },
  {
    icon: <ShieldCheck size={26} aria-hidden />,
    title: "The practice reviews it",
    body: "The practice checks your details before patients can book you. Therapists join by invitation and approval of the practice.",
  },
  {
    icon: <CalendarCheck size={26} aria-hidden />,
    title: "Set your hours and services",
    body: "Weekly hours, session types, lengths and prices. Patients see your real open times and request them; you confirm.",
  },
];

export default async function ForTherapistsPage() {
  const practice = await getPractice();
  const text = await getPageText("for-therapists");
  return (
    <>
      <PageHero
        image="service-realignment"
        imageRatio="4/3"
        label={text["hero.label"]}
        title={text["hero.title"]}
        highlight={text["hero.highlight"]}
        body={text["hero.body"]}
        actions={
          <>
            <Button href={api ? "/login?portal=therapist" : "/therapist"} variant="magenta" size="lg" pill>
              {api ? "Therapist log in" : "Open the therapist portal"}
              <ArrowRight size={18} aria-hidden />
            </Button>
            <Button href="/contact" variant="outline" size="lg" pill>
              <Phone size={17} aria-hidden />
              Talk to the practice
            </Button>
          </>
        }
      />

      {/* ========================== JOIN THE PRACTICE ========================== */}
      <Section>
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <Reveal className="lg:sticky lg:top-36 lg:self-start">
            <Eyebrow>Working with the practice</Eyebrow>
            <Headline light="Join by" strong="invitation" className="mt-5" />
            <p className="mt-5 max-w-md text-[1.0625rem] leading-relaxed text-ink-600">
              {BRAND} is the practice of {PRACTICE.practitioner.name}, {PRACTICE.practitioner.credential}. Therapists who
              work with the practice use this portal for their own patients, hours and services, under the
              practice&apos;s name and standards.
            </p>
            {!api && (
              <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-600">
                The portal shown here is a working demonstration on sample data, not a directory of other providers.
              </p>
            )}
            <Button href={api ? "/signup" : "/therapist"} variant="magenta" size="lg" pill className="mt-8">
              {api ? "Create a therapist account" : "Open the therapist portal"}
              <ArrowRight size={18} aria-hidden />
            </Button>
          </Reveal>
          <StepTimeline steps={JOIN_STEPS} />
        </div>
      </Section>

      {/* ================================ TOOLS ================================ */}
      <Section tone="cream">
        <Reveal className="max-w-2xl">
          <Headline light="Everything on" strong="one screen" />
          <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
            {api
              ? "Booking requests, weekly hours, services and prices work today. The other tools are on the way, and marked as such."
              : "Click through every screen of the therapist portal with sample data, no account needed."}
          </p>
        </Reveal>

        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((t, i) => (
            <Reveal as="li" key={t.name} delay={(i % 3) * 70}>
              <div className="group h-full rounded-[1.75rem] border border-ink-100 bg-white p-7 transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-1 hover:border-magenta-200 hover:shadow-[var(--shadow-lift)] motion-reduce:hover:translate-y-0">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-magenta-50 text-magenta-600 transition-colors duration-300 group-hover:bg-magenta-500 group-hover:text-white">
                    <t.icon size={21} aria-hidden />
                  </span>
                  {api && (
                    <span
                      className={
                        LIVE_TOOLS.has(t.name)
                          ? "rounded-full bg-mint-50 px-2.5 py-1 text-xs font-semibold text-mint-700"
                          : "rounded-full bg-ink-50 px-2.5 py-1 text-xs font-semibold text-ink-600"
                      }
                    >
                      {LIVE_TOOLS.has(t.name) ? "Available now" : "On the way"}
                    </span>
                  )}
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-ink-900">{t.name}</h3>
                <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-ink-600">{t.body}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </Section>

      <ClosingCta
        light="Work with"
        strong="the practice"
        slot="service-realignment"
        body={
          api
            ? "Already have an account? Log in to manage your requests and hours. New to the practice? Create a therapist account and the practice will review it."
            : "The portal runs on sample data so you can click through every screen without an account."
        }
        actions={
          <>
            <Button href={api ? "/login?portal=therapist" : "/therapist"} variant="magenta" size="lg" pill>
              {api ? "Therapist log in" : "Open the therapist portal"}
              <ArrowRight size={18} aria-hidden />
            </Button>
            <Button href={api ? "/signup" : "/patient"} variant="outline" size="lg" pill>
              {api ? "Create an account" : "Patient portal"}
            </Button>
          </>
        }
        note={
          <>
            Questions first? Call the practice on{" "}
            <a href={telHref(practice.phone)} className="font-semibold text-white underline underline-offset-2">
              {practice.phone}
            </a>
            .
          </>
        }
      />
    </>
  );
}
