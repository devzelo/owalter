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
  { title: "Blog", body: "Create, edit, schedule, publish and unpublish articles", icon: FileText },
  { title: "Videos", body: "Videos and video categories", icon: Video },
  { title: "Podcasts", body: "Podcasts and episodes", icon: Mic },
  { title: "Programs & exercises", body: "Shared with the patient portal", icon: Dumbbell },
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

  return (
    <>
      <h1 className="font-display text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-ink-900 sm:text-[2rem]">
        {user ? `Welcome, ${firstName(user.name)}` : "Admin portal"}
      </h1>
      <p className="mt-1 max-w-2xl text-sm text-ink-500">
        Content and account management for the Owalter platform. Each module below gets its own
        screen as it is built.
      </p>

      {!user && (
        <p className="mt-5 flex max-w-2xl items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-[0.8125rem] leading-relaxed text-blue-900">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
          This build isn&apos;t connected to the Owalter API, so it shows the module map only.
        </p>
      )}

      {pending > 0 && (
        <Link
          href="/users"
          className="mt-5 flex max-w-2xl items-center gap-3 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-[0.8125rem] font-semibold text-amber-700 transition-colors hover:border-amber-500"
        >
          <Hourglass size={16} className="shrink-0" aria-hidden />
          <span className="flex-1">
            {pending} therapist{pending === 1 ? " is" : "s are"} waiting for approval
          </span>
          <ArrowRight size={16} className="shrink-0" aria-hidden />
        </Link>
      )}

      {messages > 0 && (
        <Link
          href="/messages"
          className={`${pending > 0 ? "mt-3" : "mt-5"} flex max-w-2xl items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-[0.8125rem] font-semibold text-blue-900 transition-colors hover:border-blue-500`}
        >
          <Inbox size={16} className="shrink-0" aria-hidden />
          <span className="flex-1">
            {messages} website message{messages === 1 ? " is" : "s are"} waiting
          </span>
          <ArrowRight size={16} className="shrink-0" aria-hidden />
        </Link>
      )}

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((m) => {
          const content = (
            <Card hover={Boolean(m.href)} className="flex h-full items-start gap-4 p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <m.icon size={20} aria-hidden />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[0.9375rem] font-bold">{m.title}</h2>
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
