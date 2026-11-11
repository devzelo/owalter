"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Hourglass, Inbox, Info, type LucideIcon } from "lucide-react";
import { Band, BandEyebrow, BandTitle } from "@owalter/ui/components/Band";
import { firstName } from "@owalter/ui/lib/utils";
import { useAdminSession } from "@/components/AdminGate";
import { MODULES, ModuleGrid } from "@/components/Modules";
import { api } from "@/lib/api";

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
      <ModuleGrid modules={MODULES} />
    </>
  );
}
