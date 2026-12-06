import Link from "next/link";
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Facebook,
  Instagram,
  Youtube,
  Twitter,
} from "lucide-react";
import { Logo } from "@owalter/ui/brand/Logo";
import { TikTok } from "@/components/brand/TikTokIcon";
import { LEGAL_DOCS } from "@/lib/data/legal";
import { PRACTICE } from "@/lib/data/site";
import { telHref } from "@owalter/contracts";
import { getPractice } from "@/lib/content/practice";

const COLUMNS = [
  {
    title: "Care",
    links: [
      { label: "Physical Therapy", href: "/physical-therapy" },
      { label: "For Patients", href: "/for-patients" },
      { label: "For Therapists", href: "/for-therapists" },
      { label: "Book an evaluation", href: "/#book" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Blog", href: "/blog" },
      { label: "Podcasts", href: "/podcasts" },
      { label: "Videos", href: "/videos" },
      { label: "Exercises", href: "/exercises" },
      { label: "Programs", href: "/programs" },
    ],
  },
  {
    title: "Practice",
    links: [
      { label: "About Dr. Walters", href: "/about" },
      { label: "Reviews", href: "/reviews" },
      { label: "Contact", href: "/contact" },
      { label: "All resources", href: "/resources" },
    ],
  },
  {
    title: "Portal",
    links: [
      { label: "Log in", href: "/login" },
      { label: "Create an account", href: "/signup" },
      { label: "Patient portal", href: "/patient" },
      { label: "Therapist portal", href: "/therapist" },
    ],
  },
];

const LEGAL = [LEGAL_DOCS.privacy, LEGAL_DOCS.terms, LEGAL_DOCS.notice];

const SOCIAL = [
  { icon: Facebook, href: PRACTICE.social.facebook, label: "Facebook" },
  { icon: Instagram, href: PRACTICE.social.instagram, label: "Instagram" },
  { icon: Youtube, href: PRACTICE.social.youtube, label: "YouTube" },
  { icon: Twitter, href: PRACTICE.social.twitter, label: "X / Twitter" },
  { icon: TikTok, href: PRACTICE.social.tiktok, label: "TikTok" },
];

export async function Footer() {
  const practice = await getPractice();
  return (
    <footer className="overflow-hidden bg-blue-950 text-ink-300 [contain-intrinsic-size:auto_40rem] [content-visibility:auto]">
      <div className="mx-auto max-w-[84rem] px-5 pt-16 pb-10 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2.7fr]">
          <div className="min-w-0">
            <Logo markClassName="h-11" tone="white" />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-ink-300">
              {PRACTICE.mission}
            </p>
            <p className="mt-3 text-sm font-semibold text-white">
              {PRACTICE.practitioner.name}, {PRACTICE.practitioner.credential}
            </p>
            <p className="text-xs text-ink-300">{PRACTICE.practitioner.title}</p>

            <div className="mt-6 space-y-2.5 text-sm pointer-coarse:space-y-0">
              <a
                href={telHref(practice.phone)}
                className="flex items-center gap-2.5 text-ink-300 transition-colors hover:text-white pointer-coarse:min-h-11"
              >
                <Phone size={15} className="shrink-0 text-flame-400" />
                {practice.phone}
              </a>
              <a
                href={`mailto:${practice.email}`}
                className="flex items-center gap-2.5 break-all text-ink-300 transition-colors hover:text-white pointer-coarse:min-h-11"
              >
                <Mail size={15} className="shrink-0 text-flame-400" />
                {practice.email}
              </a>
              <p className="flex items-center gap-2.5 text-ink-300 pointer-coarse:min-h-11">
                <MapPin size={15} className="shrink-0 text-flame-400" />
                {practice.area.short}
              </p>
            </div>

            <div className="mt-5 space-y-1 border-t border-white/10 pt-5">
              <p className="flex items-center gap-2 text-xs font-bold text-white">
                <Clock size={13} className="text-flame-400" />
                Hours
              </p>
              {practice.hours.map((h) => (
                <p key={h.days} className="text-xs text-ink-300">
                  <span className="text-white">{h.days}</span> · {h.time}
                </p>
              ))}
            </div>

            <div className="mt-6 flex gap-2.5">
              {SOCIAL.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="flex h-10 w-10 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-full border border-white/15 text-ink-300 transition-colors hover:border-flame-550 hover:bg-flame-550 hover:text-white"
                >
                  <s.icon size={16} />
                </a>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLUMNS.map((col) => (
              <div key={col.title} className="min-w-0">
                <h2 className="font-sans text-[0.6875rem] font-bold tracking-[0.1em] text-white uppercase">
                  {col.title}
                </h2>
                <ul className="mt-4 space-y-2.5 pointer-coarse:mt-2 pointer-coarse:space-y-0">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link
                        href={l.href}
                        className="text-sm text-ink-300 transition-colors hover:text-white pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-7 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
            <p className="text-xs text-white/60">© 2026 {PRACTICE.legalName}. All rights reserved.</p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1">
              {LEGAL.map((d) => (
                <li key={d.path}>
                  <Link
                    href={d.path}
                    className="text-xs text-white/60 underline-offset-2 transition-colors hover:text-white hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                  >
                    {d.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <p className="max-w-xl text-xs text-white/60">
            Information on this site is for general education and is not a
            substitute for individual medical advice.
          </p>
        </div>
      </div>

      {/* Oversized wordmark (docs/design/MASTER.md §4.12): decoration only,
          drawn as SVG so it's never read out or treated as low-contrast text. */}
      <svg aria-hidden viewBox="0 0 1000 120" className="pointer-events-none mx-auto block w-full max-w-[84rem] px-5 select-none sm:px-8">
        <text
          x="500"
          y="118"
          textAnchor="middle"
          textLength="990"
          lengthAdjust="spacingAndGlyphs"
          fontSize="150"
          className="fill-white/[0.07] font-display font-light"
        >
          {PRACTICE.practitioner.firstName} Walters
        </text>
      </svg>
    </footer>
  );
}
