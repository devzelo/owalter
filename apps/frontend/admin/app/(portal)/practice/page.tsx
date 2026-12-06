"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Clock, CreditCard, MapPin, Phone, Plus, Stethoscope, Trash2 } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { DISCIPLINES, PRACTICE_DEFAULTS, practiceDetailsSchema, serviceAreaSentence, type PracticeDetails } from "@owalter/contracts";
import { PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { Checkbox, TextArea, TextInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

const lines = (value: string) => value.split("\n").map((l) => l.trim()).filter(Boolean);

/**
 * The practice's own details (client feedback 2026-12-03, §1.3–1.10, §10):
 * what the website shows in the footer, on Contact, on the sign-in pages and
 * the home page. Saved whole; the website shows a change within moments.
 */
export default function PracticeDetailsPage() {
  const { toast } = useToast();
  const [saved, setSaved] = useState<PracticeDetails>(PRACTICE_DEFAULTS);
  const [form, setForm] = useState<PracticeDetails>(PRACTICE_DEFAULTS);
  const [cities, setCities] = useState(PRACTICE_DEFAULTS.area.cities.join("\n"));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(Boolean(api));
  const [busy, setBusy] = useState(false);

  const load = (p: PracticeDetails) => {
    setSaved(p);
    setForm(p);
    setCities(p.area.cities.join("\n"));
  };

  useEffect(() => {
    if (!api) return;
    api
      .adminPractice()
      .then(({ practice }) => load(practice))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
        else toast({ title: "Couldn't open the practice details", body: err instanceof ApiError ? err.message : undefined, tone: "warning" });
      })
      .finally(() => setLoading(false));
  }, [toast]);

  const current: PracticeDetails = { ...form, area: { ...form.area, cities: lines(cities) } };
  const changed = JSON.stringify(current) !== JSON.stringify(saved);
  const set = (patch: Partial<PracticeDetails>) => setForm((f) => ({ ...f, ...patch }));
  const err = (path: string) => errors[path];

  const save = async () => {
    if (!api) return;
    const parsed = practiceDetailsSchema.safeParse(current);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message])));
      toast({ title: "Check the highlighted fields", tone: "warning" });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { practice } = await api.adminUpdatePractice(parsed.data);
      load(practice);
      toast({ title: "Saved", body: "The website shows it within moments.", tone: "success" });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) window.location.assign("/login?expired=1");
      else toast({ title: "That didn't save", body: e instanceof ApiError ? e.message : "Please try again.", tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="text-sm text-ink-500">Opening…</p>;

  return (
    <>
      <PageHeading
        title="Practice details"
        subtitle="Your phone, hours, service area, payment and experience, as the website shows them in the footer, on Contact, the home page and the sign-in pages."
        action={
          <Button variant="magenta" size="md" disabled={busy || !changed || !api} onClick={() => void save()}>
            {busy ? "Saving…" : changed ? "Save changes" : "Saved"}
          </Button>
        }
      />

      <div className="space-y-6">
        <Card>
          <CardHeader title="Contact" icon={<Phone size={17} />} />
          <CardBody className="grid gap-5 sm:grid-cols-2">
            <TextInput label="Phone" name="phone" value={form.phone} error={err("phone")} maxLength={30} onChange={(e) => set({ phone: e.target.value })} />
            <TextInput label="Email" name="email" type="email" value={form.email} error={err("email")} onChange={(e) => set({ email: e.target.value })} />
            <TextInput
              label="Languages"
              name="languages"
              hint="Shown on the home page, Contact and the footer"
              value={form.languages}
              error={err("languages")}
              maxLength={80}
              wrapClassName="sm:col-span-2"
              onChange={(e) => set({ languages: e.target.value })}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Hours" icon={<Clock size={17} />} subtitle="One line per group of days" />
          <CardBody className="space-y-4">
            {form.hours.map((h, i) => (
              <div key={i} className="flex flex-wrap items-end gap-3">
                <TextInput
                  label="Days"
                  name={`hours.${i}.days`}
                  value={h.days}
                  error={err(`hours.${i}.days`)}
                  maxLength={40}
                  wrapClassName="min-w-[12rem] flex-1"
                  onChange={(e) => set({ hours: form.hours.map((x, j) => (j === i ? { ...x, days: e.target.value } : x)) })}
                />
                <TextInput
                  label="Time"
                  name={`hours.${i}.time`}
                  value={h.time}
                  error={err(`hours.${i}.time`)}
                  maxLength={40}
                  wrapClassName="min-w-[12rem] flex-1"
                  onChange={(e) => set({ hours: form.hours.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)) })}
                />
                {form.hours.length > 1 && (
                  <Button variant="ghost" size="sm" aria-label={`Remove ${h.days || "this line"}`} onClick={() => set({ hours: form.hours.filter((_, j) => j !== i) })}>
                    <Trash2 size={15} aria-hidden />
                  </Button>
                )}
              </div>
            ))}
            {form.hours.length < 4 && (
              <Button variant="outline" size="sm" onClick={() => set({ hours: [...form.hours, { days: "", time: "" }] })}>
                <Plus size={15} aria-hidden />
                Add a line
              </Button>
            )}
            <TextInput
              label="Hours, short"
              name="hoursShort"
              hint="Where there's room for a few words only, such as the sign-in page"
              value={form.hoursShort}
              error={err("hoursShort")}
              maxLength={40}
              onChange={(e) => set({ hoursShort: e.target.value })}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Service area" icon={<MapPin size={17} />} subtitle="A city or area only: the website never shows a street address" />
          <CardBody className="space-y-5">
            <TextInput
              label="In a few words"
              name="area.short"
              hint="For tight places, such as the top of the website"
              value={form.area.short}
              error={err("area.short")}
              maxLength={60}
              onChange={(e) => set({ area: { ...form.area, short: e.target.value } })}
            />
            <TextInput
              label="Opening sentence"
              name="area.lead"
              value={form.area.lead}
              error={err("area.lead")}
              maxLength={200}
              onChange={(e) => set({ area: { ...form.area, lead: e.target.value } })}
            />
            <TextArea
              label="Cities"
              name="area.cities"
              hint="One per line, in the order to show them"
              rows={8}
              value={cities}
              error={Object.entries(errors).find(([k]) => k.startsWith("area.cities"))?.[1]}
              onChange={(e) => setCities(e.target.value)}
            />
            <TextInput
              label="After the list"
              name="area.outside"
              value={form.area.outside}
              error={err("area.outside")}
              maxLength={200}
              onChange={(e) => set({ area: { ...form.area, outside: e.target.value } })}
            />
            <div className="rounded-xl bg-ink-50 px-4 py-3 text-sm leading-relaxed text-ink-700">
              <p className="text-xs font-semibold text-ink-500">On the website</p>
              <p className="mt-1">
                {serviceAreaSentence(current.area)} {current.area.outside}
              </p>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Payment" icon={<CreditCard size={17} />} />
          <CardBody className="space-y-5">
            <TextInput
              label="In a few words"
              name="payment.summary"
              value={form.payment.summary}
              error={err("payment.summary")}
              maxLength={80}
              onChange={(e) => set({ payment: { ...form.payment, summary: e.target.value } })}
            />
            <TextArea
              label="In a sentence or two"
              name="payment.detail"
              hint="On the home page, Physical Therapy, For Patients and Contact"
              rows={3}
              value={form.payment.detail}
              error={err("payment.detail")}
              maxLength={400}
              onChange={(e) => set({ payment: { ...form.payment, detail: e.target.value } })}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Experience" icon={<BadgeCheck size={17} />} subtitle="How the website introduces you" />
          <CardBody className="space-y-5">
            <TextInput
              label="Badge"
              name="experience.badge"
              hint="The sign-in pages and the home page"
              value={form.experience.badge}
              error={err("experience.badge")}
              maxLength={120}
              onChange={(e) => set({ experience: { ...form.experience, badge: e.target.value } })}
            />
            <TextArea
              label="Short"
              name="experience.short"
              hint="Where you're introduced in a sentence or two"
              rows={3}
              value={form.experience.short}
              error={err("experience.short")}
              maxLength={300}
              onChange={(e) => set({ experience: { ...form.experience, short: e.target.value } })}
            />
            <TextArea
              label="Your story"
              name="experience.story"
              hint="The About page"
              rows={4}
              value={form.experience.story}
              error={err("experience.story")}
              maxLength={600}
              onChange={(e) => set({ experience: { ...form.experience, story: e.target.value } })}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Services offered" icon={<Stethoscope size={17} />} subtitle="Therapist sign-up and the filters show only these" />
          <CardBody className="grid gap-3 sm:grid-cols-2">
            {DISCIPLINES.map((d) => (
              <Checkbox
                key={d}
                label={d}
                checked={form.disciplines.includes(d)}
                onChange={(on) => set({ disciplines: on ? DISCIPLINES.filter((x) => x === d || form.disciplines.includes(x)) : form.disciplines.filter((x) => x !== d) })}
              />
            ))}
            {err("disciplines") && (
              <p role="alert" className="text-sm text-rose-700">
                {err("disciplines")}
              </p>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
