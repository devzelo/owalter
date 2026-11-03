"use client";

import { useState } from "react";
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  User,
  ArrowRight,
  CheckCircle2,
  MessageSquare,
  AlertTriangle,
  Facebook,
  Instagram,
  Youtube,
} from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { TextInput, TextArea, SelectInput, Checkbox } from "@owalter/ui/components/Field";
import { Reveal, SectionLabel } from "@/components/marketing/Reveal";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";
import { PRACTICE, CONDITIONS } from "@/lib/data/site";

/**
 * Until the contact endpoint exists, the live site hands the message to the
 * visitor's own email app, addressed to the practice: nothing claims to have
 * been sent when it hasn't.
 */
function emailTo(form: { name: string; email: string; phone: string; area: string; message: string }) {
  const lines = [form.message.trim(), "", `Name: ${form.name.trim()}`, `Email: ${form.email.trim()}`];
  if (form.phone.trim()) lines.push(`Phone: ${form.phone.trim()}`);
  if (form.area) lines.push(`Area: ${form.area}`);
  const body = lines.join("\n");
  const subject = `Website message from ${form.name.trim()}`;
  return `${PRACTICE.emailHref}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export default function ContactPage() {
  const { toast } = useToast();
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ name: "", email: "", phone: "", area: "", message: "" });

  const submit = () => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Please tell us your name";
    if (!form.email.trim()) next.email = "We need an email to reply to";
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email))
      next.email = "That doesn't look like a valid email";
    if (form.message.trim().length < 12)
      next.message = "A little more detail helps us help you";

    setErrors(next);
    if (Object.keys(next).length) {
      toast({
        title: "Check the highlighted fields",
        body: "A couple of things need fixing before this can send.",
        tone: "warning",
      });
      return;
    }

    setSent(true);
    if (api) {
      window.location.href = emailTo(form);
      return;
    }
    toast({
      title: "Message ready to send",
      body: "This is a frontend demo — nothing left your browser.",
      tone: "success",
    });
  };

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-mesh-warm">
        <div className="pointer-events-none absolute -top-40 -right-32 h-[24rem] w-[24rem] animate-[var(--animate-blob)] rounded-full bg-flame-200/30 blur-3xl" />
        <div className="relative mx-auto max-w-[84rem] px-5 py-20 text-center sm:px-8 sm:py-24">
          <Reveal>
            <SectionLabel>Contact</SectionLabel>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="mx-auto mt-6 max-w-3xl font-display text-[2.25rem] leading-[1.08] font-extrabold tracking-[-0.03em] text-balance sm:text-[3.1rem]">
              Book an appointment,{" "}
              <span className="text-gradient-brand">or just ask a question</span>
            </h1>
          </Reveal>
          <Reveal delay={140}>
            <p className="mx-auto mt-6 max-w-2xl text-[1.0625rem] leading-relaxed text-ink-500">
              {PRACTICE.contactPromise}
            </p>
          </Reveal>
          <Reveal delay={200}>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Button href={PRACTICE.phoneHref} size="lg">
                <Phone size={18} />
                {PRACTICE.phone}
              </Button>
              <Button href={PRACTICE.emailHref} variant="outline" size="lg">
                <Mail size={17} />
                Email the practice
              </Button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Form + details */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto grid max-w-[84rem] gap-12 px-5 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <Reveal className="min-w-0">
            <div className="rounded-3xl border border-ink-100 bg-white p-7 shadow-[var(--shadow-soft)] sm:p-9">
              {sent ? (
                <div className="flex flex-col items-center py-12 text-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-mint-50 text-mint-600">
                    <CheckCircle2 size={30} />
                  </span>
                  <h2 className="mt-5 font-display text-2xl font-extrabold">
                    {api ? "Your message is ready in your email app" : "Thanks — that's everything we need"}
                  </h2>
                  <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-500">
                    {api ? (
                      <>
                        Press send there and it goes straight to {PRACTICE.email}. If no
                        email app opened, write to that address directly.
                      </>
                    ) : (
                      <>
                        In the live site this would reach the practice and you would
                        get a reply within one business day. This build is frontend
                        only, so nothing left your browser.
                      </>
                    )}
                  </p>
                  <p className="mt-4 text-sm font-semibold text-ink-700">
                    Need an answer sooner? Call {PRACTICE.phone}.
                  </p>
                  <div className="mt-7 flex flex-wrap justify-center gap-3">
                    <Button onClick={() => setSent(false)} variant="outline" size="md">
                      Send another
                    </Button>
                    <Button href="/physical-therapy" size="md">
                      What we treat
                      <ArrowRight size={16} />
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <h2 className="font-display text-2xl font-extrabold">
                    Send a message
                  </h2>
                  <p className="mt-2 text-sm text-ink-500">
                    Fields marked with an asterisk are required.
                  </p>

                  <div className="mt-7 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TextInput
                        label="Your name *"
                        placeholder="Full name"
                        icon={<User size={19} />}
                        value={form.name}
                        error={errors.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                      />
                      <TextInput
                        label="Email address *"
                        type="email"
                        placeholder="you@example.com"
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
                      placeholder="Tell us what's going on — how long it's been there, what makes it worse, and what you'd like to get back to doing."
                      value={form.message}
                      error={errors.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                    />

                    {/* There's no mailing list yet, so the live site doesn't offer one */}
                    {!api && (
                      <Checkbox
                        label="I'd like to hear about new articles, episodes and videos."
                        className="pt-1"
                      />
                    )}

                    <Button onClick={submit} size="lg" fullWidth className="mt-2">
                      <Send size={17} />
                      {api ? "Send by email" : "Send message"}
                    </Button>

                    <p className="text-center text-xs text-ink-400">
                      {api
                        ? `Opens your email app with this message addressed to ${PRACTICE.email}.`
                        : "Frontend demonstration — no data is transmitted or stored."}
                    </p>
                  </div>
                </>
              )}
            </div>
          </Reveal>

          <Reveal delay={120} className="min-w-0">
            <div className="space-y-5">
              <div className="rounded-3xl border border-ink-100 bg-white p-7 shadow-[var(--shadow-soft)]">
                <h3 className="font-display text-lg font-bold">Get in touch</h3>
                <div className="mt-5 space-y-4">
                  <a href={PRACTICE.phoneHref} className="group flex items-start gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-flame-50 text-flame-600 transition-colors group-hover:bg-flame-500 group-hover:text-white">
                      <Phone size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold">{PRACTICE.phone}</p>
                      <p className="text-xs text-ink-500">Call the practice</p>
                    </div>
                  </a>
                  <a href={PRACTICE.emailHref} className="group flex items-start gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-500 group-hover:text-white">
                      <Mail size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold break-all">{PRACTICE.email}</p>
                      <p className="text-xs text-ink-500">Email Dr. Walters</p>
                    </div>
                  </a>
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
                      <MapPin size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold">{PRACTICE.location}</p>
                      <p className="text-xs text-ink-500">
                        Serving {PRACTICE.serviceAreas.join(" & ")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-ink-100 bg-white p-7 shadow-[var(--shadow-soft)]">
                <h3 className="flex items-center gap-2 font-display text-lg font-bold">
                  <Clock size={17} className="text-flame-500" />
                  Office hours
                </h3>
                <div className="mt-4 space-y-2.5">
                  {PRACTICE.hours.map((h) => (
                    <div
                      key={h.days}
                      className="flex items-center justify-between gap-3 rounded-xl border border-ink-100 p-3.5"
                    >
                      <span className="text-[0.8125rem] font-semibold text-ink-700">
                        {h.days}
                      </span>
                      <span className="text-xs font-bold text-flame-600">
                        {h.time}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-ink-100 bg-white p-7 shadow-[var(--shadow-soft)]">
                <h3 className="font-display text-lg font-bold">Follow along</h3>
                <p className="mt-2 text-sm text-ink-500">
                  New stretches, clips and episodes get posted here first.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {[
                    { icon: Facebook, href: PRACTICE.social.facebook, label: "Facebook" },
                    { icon: Instagram, href: PRACTICE.social.instagram, label: "Instagram" },
                    { icon: Youtube, href: PRACTICE.social.youtube, label: "YouTube" },
                  ].map((s) => (
                    <a
                      key={s.label}
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.label}
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink-100 text-ink-600 transition-colors hover:bg-flame-500 hover:text-white"
                    >
                      <s.icon size={18} />
                    </a>
                  ))}
                </div>
              </div>

              <div className="flex gap-4 rounded-3xl border border-amber-100 bg-amber-50 p-6">
                <AlertTriangle size={19} className="mt-0.5 shrink-0 text-amber-600" />
                <div>
                  <p className="text-[0.9375rem] font-bold text-amber-900">
                    Not an emergency service
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-amber-800">
                    If you need urgent medical help, call 911 or go to your nearest
                    emergency department rather than waiting for a reply here.
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
