"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  FileText,
  Hourglass,
  Image as ImageIcon,
  Inbox,
  Info,
  LayoutTemplate,
  Library,
  MessageSquareQuote,
  Mic,
  Stethoscope,
  Users,
  Video,
  Dumbbell,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@owalter/ui/components/Badge";
import { Band, BandEyebrow, BandTitle } from "@owalter/ui/components/Band";
import { Card } from "@owalter/ui/components/Card";
import { firstName } from "@owalter/ui/lib/utils";
import { useAdminSession } from "@/components/AdminGate";
import { api } from "@/lib/api";

/* The modules the admin portal must cover (Development Agreement §3.5.1).
   Those with an href are built; the rest get their own screen as they are. */
const MODULES: { title: string; body: string; icon: LucideIcon; href?: string }[] = [
  { title: "Users", body: "Approve therapists, suspend and reactivate accounts", icon: Users, href: "/users" },
  { title: "Website messages", body: "Read and handle messages from the contact form", icon: Inbox, href: "/messages" },
  { title: "Pages", body: "Website pages and page content", icon: LayoutTemplate },
  { title: "Blog", body: "Create, edit, schedule, publish and unpublish articles", icon: FileText, href: "/blog" },
  { title: "Videos", body: "Videos and video categories", icon: Video },
  { title: "Podcasts", body: "Podcasts and episodes", icon: Mic },
  { title: "Programs & exercises", body: "The exercise library therapists build home programs from", icon: Dumbbell, href: "/exercises" },
  { title: "Providers", body: "Therapist and doctor profiles", icon: Stethoscope },
  { title: "Testimonials & FAQs", body: "Social proof and common questions", icon: MessageSquareQuote },
  { title: "Resource Hub", body: "Curate the combined resources area", icon: Library },
  { title: "Media library", body: "Images and other uploaded media", icon: ImageIcon },
  { title: "Appointments", body: "Overview of bookings across the practice", icon: CalendarDays },
];

export default function AdminHome() {
  const { user } = useAdminSession();
  const [pending, setPending] = useState(0);
  const [messages, setMessages] = useState(0);

  useEffect(() => {
    if (!user || !api) return;
    api
      .adminUsers({ role: "therapist", status: "pending" })
      .then((res) => setPending(res.pendingTherapists))
      .catch(() => setPending(0));
    api
      .adminContactRequests({ status: "new" })
      .then((res) => setMessages(res.unhandled))
      .catch(() => setMessages(0));
  }, [user]);

  const waiting = [
    pending > 0 && {
      href: "/users",
      icon: Hourglass,
      text: `${pending} therapist${pending === 1 ? " is" : "s are"} waiting for approval`,
    },
    messages > 0 && {
      href: "/messages",
      icon: Inbox,
      text: `${messages} website message${messages === 1 ? " is" : "s are"} waiting`,
    },
  ].filter((w): w is { href: string; icon: LucideIcon; text: string } => Boolean(w));

  return (
    <>
      {/* Hero: the public site's brand band, with what needs an admin on the right */}
      <Band className="px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-12">
          <div className="min-w-0">
            <BandEyebrow>Admin portal</BandEyebrow>
            {user ? (
              <BandTitle size="hero" light="Welcome," strong={firstName(user.name)} className="mt-5" />
            ) : (
              <BandTitle size="hero" light="Owalter" strong="administration" className="mt-5" />
            )}
            <p className="mt-4 max-w-xl text-base leading-relaxed text-blue-100">
              Content and account management for the Owalter platform. Each module below gets its own
              screen as it is built.
            </p>
          </div>

          <div className="min-w-0 rounded-[1.5rem] border border-white/15 bg-white/[0.06] p-5">
            <p className="text-[0.6875rem] font-bold tracking-[0.12em] text-white/75 uppercase">Waiting for you</p>
            {!user ? (
              <p className="mt-3 flex items-start gap-2.5 text-[0.8125rem] leading-relaxed text-blue-100">
                <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
                This build isn&apos;t connected to the Owalter API, so it shows the module map only.
              </p>
            ) : waiting.length === 0 ? (
              <p className="mt-3 text-[0.8125rem] leading-relaxed text-blue-100">
                Nothing right now: no therapists to approve and no unread website messages.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {waiting.map((w) => (
                  <li key={w.href}>
                    <Link
                      href={w.href}
                      className="flex min-h-12 items-center gap-3 rounded-2xl bg-white px-4 py-3 text-[0.8125rem] font-semibold text-ink-900 transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                        <w.icon size={15} aria-hidden />
                      </span>
                      <span className="flex-1">{w.text}</span>
                      <ArrowRight size={16} className="shrink-0 text-ink-400" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Band>

      <h2 className="mt-10 mb-4 flex items-center gap-3 text-xs font-bold tracking-[0.14em] text-ink-600 uppercase">
        <span aria-hidden className="h-px w-6 bg-accent" />
        Modules
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((m) => {
          const content = (
            <Card hover={Boolean(m.href)} className="flex h-full items-start gap-4 p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                <m.icon size={20} aria-hidden />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base font-bold">{m.title}</h3>
                  {m.href ? <Badge tone="mint">Live</Badge> : <Badge>Planned</Badge>}
                </div>
                <p className="mt-1 text-sm text-ink-500">{m.body}</p>
              </div>
            </Card>
          );
          return (
            <li key={m.title} className="min-w-0">
              {m.href ? (
                <Link href={m.href} className="block h-full rounded-2xl">
                  {content}
                </Link>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
