"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Facebook,
  Instagram,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  User,
  Youtube,
} from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { TikTok } from "@/components/brand/TikTokIcon";
import { Checkbox, SelectInput, TextArea, TextInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { API_URL } from "@/lib/api-url";
import { CONDITIONS, PRACTICE } from "@/lib/data/site";
import { Reveal } from "./Reveal";
import { telHref } from "@owalter/contracts";
import { usePractice } from "@/components/practice/PracticeProvider";

/**
 * When online messages are closed (until patient data is authorised, BAA §9.4)
 * or the API can't be reached, the message goes to the visitor's own email
 * app instead, addressed to the practice: nothing claims to have been sent
 * when it hasn't.
 */
function emailTo(practiceEmail: string, form: { name: string; email: string; phone: string; area: string; message: string }) {
  const lines = [form.message.trim(), "", `Name: ${form.name.trim()}`, `Email: ${form.email.trim()}`];
  if (form.phone.trim()) lines.push(`Phone: ${form.phone.trim()}`);
  if (form.area) lines.push(`Area: ${form.area}`);
  const body = lines.join("\n");
  const subject = `Website message from ${form.name.trim()}`;
  return `mailto:${practiceEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

const SOCIAL = [
  { icon: Facebook, href: PRACTICE.social.facebook, label: "Facebook" },
  { icon: Instagram, href: PRACTICE.social.instagram, label: "Instagram" },
  { icon: Youtube, href: PRACTICE.social.youtube, label: "YouTube" },
  { icon: TikTok, href: PRACTICE.social.tiktok, label: "TikTok" },
];

/** Sent: stored for the practice. Email: handed to the visitor's email app. Demo: nothing left the browser. */
type Outcome = "sent" | "email" | "demo";

const EMPTY = { name: "", email: "", phone: "", area: "", message: "" };

/** The message form and the practice's details, side by side (docs/design/MASTER.md §4). */
export function ContactForm() {
  const practice = usePractice();
  const { toast } = useToast();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState(EMPTY);
  // Spam checks the API makes (plan §5.2): a field people never see, and how
  // long the form was open before it was sent.
  const [trap, setTrap] = useState("");
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = Date.now();
  }, []);

  const submit = async () => {
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = "Please tell us your name";
    if (!form.email.trim()) next.email = "We need an email to reply to";
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) next.email = "That doesn't look like a valid email";
    if (form.message.trim().length < 12) next.message = "A little more detail helps us help you";
    setErrors(next);
    if (Object.keys(next).length) {
      toast({ title: "Check the highlighted fields", body: "A couple of things need fixing before this can send.", tone: "warning" });
      return;
    }
    if (!API_URL) {
      setOutcome("demo");
      toast({ title: "Message ready to send", body: "This is a frontend demo — nothing left your browser.", tone: "success" });
      return;
    }
    setBusy(true);
    try {
      // The API client loads on send, not with the page: most visitors never send.
      const { api } = await import("@/lib/api");
      await api!.sendContact({ ...form, website: trap, ...(openedAt.current ? { startedAt: openedAt.current } : {}) });
      setOutcome("sent");
    } catch (err) {
      // An ApiError, known by name since its class is in the lazily loaded client.
      // Anything else (the client failing to load) is treated like an unreachable API.
      const failure = err instanceof Error && err.name === "ApiError" ? (err as Error & { code: string; status: number }) : null;
      if (!failure || failure.code === "patient_data_disabled" || failure.code === "network" || failure.status >= 500) {
        setOutcome("email");
        window.location.href = emailTo(practice.email, form);
      } else {
        toast({ title: "That didn't send", body: failure.message, tone: "error" });
      }
    } finally {
      setBusy(false);
    }
  };

  const again = () => {
    setOutcome(null);
    setForm(EMPTY);
    openedAt.current = Date.now();
  };

  return (
    <section className="bg-cream-100 py-16 sm:py-24">
      <div className="mx-auto grid max-w-[84rem] gap-8 px-5 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
        <Reveal className="min-w-0">
          <div className="rounded-[1.75rem] border border-ink-100 bg-white p-7 shadow-[var(--shadow-soft)] sm:p-10">
            {outcome ? (
              <div className="flex flex-col items-center py-12 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-mint-50 text-mint-600 motion-safe:animate-scale-in">
                  <CheckCircle2 size={30} aria-hidden />
                </span>
                <h2 className="mt-5 font-display text-2xl font-bold">
                  {outcome === "sent"
                    ? "Thanks, your message is with the practice"
                    : outcome === "email"
                      ? "Your message is ready in your email app"
                      : "Thanks — that's everything we need"}
                </h2>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-600">
                  {outcome === "sent" ? (
                    <>You&apos;ll get a reply within one business day, by email or phone.</>
                  ) : outcome === "email" ? (
                    <>
                      Press send there and it goes straight to {practice.email}. If no email app opened, write to that
                      address directly.
                    </>
                  ) : (
                    <>
                      In the live site this would reach the practice and you would get a reply within one business day.
                      This build is frontend only, so nothing left your browser.
                    </>
                  )}
                </p>
                <p className="mt-4 text-sm font-semibold text-ink-700">Need an answer sooner? Call {practice.phone}.</p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <Button onClick={again} variant="outline" size="md" pill>
                    Send another
                  </Button>
                  <Button href="/physical-therapy" size="md" pill>
                    What we treat
                    <ArrowRight size={16} aria-hidden />
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <h2 className="font-display text-2xl font-bold sm:text-[1.75rem]">Send a message</h2>
                <p className="mt-2 text-sm text-ink-600">Fields marked with an asterisk are required.</p>
                <div className="mt-7 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextInput
                      label="Your name *"
                      placeholder="Full name"
                      autoComplete="name"
                      maxLength={120}
                      icon={<User size={19} />}
                      value={form.name}
                      error={errors.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                    <TextInput
                      label="Email address *"
                      type="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      icon={<Mail size={19} />}
                      value={form.email}
                      error={errors.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextInput
                      label="Phone number"
                      type="tel"
                      placeholder="(000) 000-0000"
                      autoComplete="tel"
                      maxLength={30}
                      icon={<Phone size={19} />}
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                    <SelectInput
                      label="What's bothering you?"
                      icon={<MessageSquare size={19} />}
                      value={form.area}
                      onChange={(e) => setForm({ ...form, area: e.target.value })}
                    >
                      <option value="">Choose an area</option>
                      {CONDITIONS.map((c) => (
                        <option key={c.id}>{c.name}</option>
                      ))}
                      <option>Something else</option>
                    </SelectInput>
                  </div>
                  <TextArea
                    label="Message *"
                    rows={6}
                    maxLength={4000}
                    placeholder="Ask us anything, like whether we can help, when we're free, or what a first visit is like."
                    hint="No need for medical details here. We'll go through those with you in person."
                    value={form.message}
                    error={errors.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                  />
                  {/* People never see this; bots fill it in, and the API quietly drops their message. */}
                  <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
                    <label>
                      Website
                      <input name="website" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
                    </label>
                  </div>
                  {/* There's no mailing list yet, so the live site doesn't offer one. */}
                  {!API_URL && <Checkbox label="I'd like to hear about new articles, episodes and videos." className="pt-1" />}
                  <Button onClick={submit} size="lg" pill fullWidth className="mt-2" disabled={busy}>
                    {busy ? <Loader2 size={17} className="animate-spin" aria-hidden /> : <Send size={17} aria-hidden />}
                    {busy ? "Sending…" : "Send message"}
                  </Button>
                  <p className="text-center text-xs text-ink-600">
                    {API_URL
                      ? `Goes to the practice, encrypted. For anything urgent, call ${practice.phone}.`
                      : "Frontend demonstration — no data is transmitted or stored."}
                  </p>
                </div>
              </>
            )}
          </div>
        </Reveal>

        <Reveal delay={120} className="min-w-0">
          <div className="space-y-5">
            {/* The quickest ways in, on the brand dark. */}
            <div className="relative overflow-hidden rounded-[1.75rem] bg-blue-950 p-7 text-white sm:p-8">
              <div aria-hidden className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-blue-500/30 blur-3xl" />
              <h2 className="relative font-display text-lg font-bold text-white">Get in touch</h2>
              <ul className="relative mt-5 space-y-3">
                <li>
                  <a href={telHref(practice.phone)} className="group flex items-center gap-4 rounded-2xl p-2 -m-2 transition-colors hover:bg-white/[0.06]">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-flame-550 text-white">
                      <Phone size={17} aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-lg font-bold">{practice.phone}</span>
                      <span className="block text-sm text-blue-100">Call the practice</span>
                    </span>
                  </a>
                </li>
                <li>
                  <a href={`mailto:${practice.email}`} className="group flex items-center gap-4 rounded-2xl p-2 -m-2 transition-colors hover:bg-white/[0.06]">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
                      <Mail size={17} aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold break-all">{practice.email}</span>
                      <span className="block text-sm text-blue-100">Email the practice</span>
                    </span>
                  </a>
                </li>
                <li className="flex items-center gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
                    <MapPin size={17} aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{practice.area.short}</span>
                    <span className="block text-sm text-blue-100">{practice.languages}</span>
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-[1.75rem] border border-ink-100 bg-white p-7">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <Clock size={17} className="text-flame-600" aria-hidden />
                Hours
              </h2>
              <ul className="mt-4 divide-y divide-ink-100">
                {practice.hours.map((h) => (
                  <li key={h.days} className="flex items-center justify-between gap-3 py-3">
                    <span className="text-sm font-semibold text-ink-700">{h.days}</span>
                    <span className="text-sm font-bold text-flame-700">{h.time}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[1.75rem] border border-ink-100 bg-white p-7">
              <h2 className="font-display text-lg font-bold">Follow along</h2>
              <p className="mt-2 text-sm text-ink-600">New stretches, clips and episodes get posted here first.</p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {SOCIAL.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${s.label} (opens in a new tab)`}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-ink-200 text-ink-700 transition-colors hover:border-flame-550 hover:bg-flame-550 hover:text-white"
                  >
                    <s.icon size={18} aria-hidden />
                  </a>
                ))}
              </div>
            </div>

            <div className="flex gap-4 rounded-[1.75rem] border border-amber-100 bg-amber-50 p-6">
              <AlertTriangle size={19} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
              <div>
                <p className="text-[0.9375rem] font-bold text-amber-900">Not an emergency service</p>
                <p className="mt-1.5 text-sm leading-relaxed text-amber-900">
                  If you need urgent medical help, call 911 or go to your nearest emergency department rather than waiting
                  for a reply here.
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
