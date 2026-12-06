"use client";

import { useEffect, useMemo, useState } from "react";
import { Briefcase, CheckCircle2, Clock, Info, Phone, Save, User, UserRound } from "lucide-react";
import {
  VISIT_MODE_LABELS,
  accountUpdateInputSchema,
  servicePrice,
  therapistProfileInputSchema,
  type TherapistProfile,
} from "@owalter/contracts";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { PageHeading } from "@owalter/ui/components/Bits";
import { Checkbox, SelectInput, TextArea, TextInput, Toggle } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { api } from "@/lib/api";
import { useSessionRefresh, useSessionUser } from "@/lib/session";
import { apiErrorMessage, redirectIfSessionEnded, useApi } from "@/lib/use-api";

/** Monday first, the order people read a week in. Sunday is stored as 0. */
const WEEK = [
  { day: 1, label: "Monday" },
  { day: 2, label: "Tuesday" },
  { day: 3, label: "Wednesday" },
  { day: 4, label: "Thursday" },
  { day: 5, label: "Friday" },
  { day: 6, label: "Saturday" },
  { day: 0, label: "Sunday" },
];

const TIME_ZONES = [
  { value: "America/New_York", label: "Eastern Time" },
  { value: "America/Chicago", label: "Central Time" },
  { value: "America/Denver", label: "Mountain Time" },
  { value: "America/Phoenix", label: "Arizona Time" },
  { value: "America/Los_Angeles", label: "Pacific Time" },
];

/** Quarter-hour times from 6 AM to 10 PM. */
const TIMES = Array.from({ length: 65 }, (_, i) => {
  const minutes = 6 * 60 + i * 15;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const value = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  const label = `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
  return { value, label };
});

type Hours = Record<number, { open: boolean; from: string; to: string }>;

const hoursFrom = (p: TherapistProfile): Hours =>
  Object.fromEntries(
    WEEK.map(({ day }) => {
      const w = p.availability.find((a) => a.day === day);
      return [day, { open: Boolean(w), from: w?.from ?? "07:00", to: w?.to ?? "19:00" }];
    }),
  );

const list = (text: string) =>
  text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/**
 * The therapist's real profile: what patients see, what they can book, and when.
 * Everything here is what the booking flow actually runs on.
 */
export function LiveTherapistProfile() {
  const { toast } = useToast();
  const user = useSessionUser();
  const live = useApi(api?.myTherapistProfile ?? null);

  const [form, setForm] = useState({
    title: "",
    location: "",
    bio: "",
    education: "",
    experienceYears: "0",
    languages: "",
    focusAreas: "",
    timeZone: "America/New_York",
    acceptingPatients: true,
  });
  /** The practice's visit types this therapist offers. */
  const [chosen, setChosen] = useState<string[]>([]);
  const [hours, setHours] = useState<Hours>({});
  const [loaded, setLoaded] = useState(false);
  // The profile's version as this page shows it, sent with each save (QA F10).
  const [version, setVersion] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  /** What's saved on the server, to tell the therapist when edits aren't live yet. */
  const [savedSnapshot, setSavedSnapshot] = useState("");

  useEffect(() => {
    const p = live.data?.profile;
    if (!p || loaded) return;
    const next = {
      title: p.title,
      location: p.location,
      bio: p.bio,
      education: p.education,
      experienceYears: String(p.experienceYears),
      languages: p.languages.join(", "),
      focusAreas: p.focusAreas.join(", "),
      timeZone: p.timeZone,
      acceptingPatients: p.acceptingPatients,
    };
    const nextHours = hoursFrom(p);
    setForm(next);
    setChosen(p.visitTypeIds);
    setHours(nextHours);
    setSavedSnapshot(JSON.stringify({ form: next, chosen: p.visitTypeIds, hours: nextHours }));
    setVersion(p.updatedAt ?? null);
    setLoaded(true);
  }, [live.data, loaded]);

  const snapshot = JSON.stringify({ form, chosen, hours });
  const dirty = loaded && snapshot !== savedSnapshot;
  /** The practice's visit types (admin portal, Visit types): the therapist chooses which they offer. */
  const visitTypes = live.data?.visitTypes ?? [];

  const openDays = useMemo(() => Object.values(hours).filter((h) => h.open).length, [hours]);
  const activeServices = visitTypes.filter((v) => chosen.includes(v.id)).length;

  const missing = [
    user?.pendingApproval && "the practice approving your account",
    activeServices === 0 && "at least one visit type",
    openDays === 0 && "at least one day of hours",
  ].filter(Boolean);

  const toggleVisitType = (id: string, on: boolean) =>
    setChosen((all) => (on ? [...all.filter((x) => x !== id), id] : all.filter((x) => x !== id)));

  const save = async () => {
    setError(undefined);
    const parsed = therapistProfileInputSchema.safeParse({
      title: form.title,
      location: form.location,
      bio: form.bio,
      education: form.education,
      experienceYears: Number(form.experienceYears) || 0,
      languages: list(form.languages),
      focusAreas: list(form.focusAreas),
      timeZone: form.timeZone,
      acceptingPatients: form.acceptingPatients,
      availability: WEEK.filter(({ day }) => hours[day]?.open).map(({ day }) => ({
        day,
        from: hours[day]!.from,
        to: hours[day]!.to,
      })),
      visitTypeIds: chosen,
      since: version,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the form and try again.");
      return;
    }
    if (!api) return;
    setBusy(true);
    try {
      const { profile: saved } = await api.saveTherapistProfile(parsed.data);
      setSavedSnapshot(snapshot);
      setVersion(saved.updatedAt ?? null);
      toast({ title: "Profile saved", body: "Patients now see these details and hours.", tone: "success" });
    } catch (err) {
      if (!redirectIfSessionEnded(err)) setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeading
        title="Profile"
        subtitle="What patients see, what they can book, and when"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Profile" }]}
        action={
          loaded ? (
            <Button variant="magenta" size="md" disabled={busy} onClick={() => void save()}>
              <Save size={16} aria-hidden />
              {busy ? "Saving…" : "Save changes"}
            </Button>
          ) : undefined
        }
      />

      {live.error ? (
        <Card>
          <ErrorState message={live.error} onRetry={() => void live.refresh()} />
        </Card>
      ) : !loaded ? (
        // Wait for the saved profile, so no control ever starts from a default value.
        <Card>
          <LoadingState label="Loading your profile…" />
        </Card>
      ) : (
        <div className="min-w-0 space-y-6">
          {live.data?.profile.listed === false ? (
            // The practice's call (admin portal, Providers): nothing the therapist saves here changes it.
            <p role="status" className="flex items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-[0.8125rem] leading-relaxed text-amber-700">
              <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
              <span>
                <span className="font-bold">The practice has taken you out of the directory.</span> Patients can&apos;t
                find or book you for now; your appointments stay as they are. Contact the practice to ask about it.
              </span>
            </p>
          ) : missing.length > 0 || !form.acceptingPatients ? (
            <p className="flex items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-[0.8125rem] leading-relaxed text-amber-700">
              <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
              <span>
                {missing.length > 0 ? (
                  <>
                    <span className="font-bold">Patients can&apos;t book you yet.</span> Still needed:{" "}
                    {missing.join(", ")}.
                  </>
                ) : (
                  <>
                    <span className="font-bold">New bookings are paused.</span> Patients can&apos;t request a
                    time until you turn &ldquo;Accepting new bookings&rdquo; back on.
                  </>
                )}{" "}
                {dirty && "Save to apply your changes."}
              </span>
            </p>
          ) : (
            <p className="flex items-start gap-3 rounded-2xl border border-mint-100 bg-mint-50 px-4 py-3 text-[0.8125rem] leading-relaxed text-mint-700">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden />
              <span>
                <span className="font-bold">Patients can book you.</span>{" "}
                {dirty ? "Save to apply your changes." : "This is what patients see now."}
              </span>
            </p>
          )}

          <NameAndPhoneCard />

          <Card>
            <CardHeader title="Practice details" icon={<User size={17} />} subtitle="Shown on your directory listing" />
            <CardBody className="min-w-0 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput
                  label="Professional title"
                  placeholder="Doctor of Physical Therapy"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
                <TextInput
                  label="Practice location"
                  placeholder="City, state"
                  hint="Shown for in-person sessions"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                />
                <TextInput
                  label="Education"
                  value={form.education}
                  onChange={(e) => setForm({ ...form, education: e.target.value })}
                />
                <TextInput
                  label="Years of experience"
                  type="number"
                  min={0}
                  max={70}
                  value={form.experienceYears}
                  onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                />
                <TextInput
                  label="Languages"
                  placeholder="English, Spanish"
                  hint="Separate with commas"
                  value={form.languages}
                  onChange={(e) => setForm({ ...form, languages: e.target.value })}
                />
                <TextInput
                  label="Focus areas"
                  placeholder="Back pain, Knee & hip"
                  hint="Separate with commas"
                  value={form.focusAreas}
                  onChange={(e) => setForm({ ...form, focusAreas: e.target.value })}
                />
              </div>
              <TextArea
                label="About you"
                rows={4}
                maxLength={2000}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Visit types I offer"
              icon={<Briefcase size={17} />}
              subtitle="What patients can book with you. The practice sets each one's length and price."
            />
            <CardBody className="min-w-0 space-y-3">
              {visitTypes.length === 0 && (
                <p className="rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-600">
                  The practice hasn&apos;t set up any visit types yet.
                </p>
              )}
              {visitTypes.map((v) => (
                <div key={v.id} className="rounded-2xl border border-ink-100 p-4">
                  <Checkbox
                    label={<span className="font-semibold text-ink-900">{v.name}</span>}
                    checked={chosen.includes(v.id)}
                    onChange={(on) => toggleVisitType(v.id, on)}
                  />
                  <p className="mt-1.5 pl-8 text-sm text-ink-600">
                    {v.durationMinutes} minutes · {servicePrice(v)} · {VISIT_MODE_LABELS[v.mode]}
                    {v.paymentNote && <span className="block text-xs text-ink-500">{v.paymentNote}</span>}
                  </p>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Weekly hours" icon={<Clock size={17} />} subtitle="Patients can only request times inside these hours" />
            <CardBody className="min-w-0 space-y-3">
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectInput
                  label="Time zone"
                  value={form.timeZone}
                  onChange={(e) => setForm({ ...form, timeZone: e.target.value })}
                >
                  {TIME_ZONES.map((z) => (
                    <option key={z.value} value={z.value}>
                      {z.label}
                    </option>
                  ))}
                </SelectInput>
                <div className="rounded-2xl border border-ink-100 px-4">
                  <Toggle
                    label="Accepting new bookings"
                    description="Turn off to pause new requests."
                    checked={form.acceptingPatients}
                    onChange={(acceptingPatients) => setForm((f) => ({ ...f, acceptingPatients }))}
                  />
                </div>
              </div>

              {WEEK.map(({ day, label }) => {
                const h = hours[day];
                if (!h) return null;
                return (
                  <div
                    key={day}
                    className="grid items-center gap-3 rounded-2xl border border-ink-100 p-3.5 sm:grid-cols-[9rem_1fr_1fr]"
                  >
                    <div className="flex items-center gap-3">
                      <Toggle
                        ariaLabel={`Open on ${label}`}
                        checked={h.open}
                        onChange={(open) => setHours((all) => ({ ...all, [day]: { ...all[day]!, open } }))}
                      />
                      <span className="text-[0.8125rem] font-bold">{label}</span>
                    </div>
                    {h.open ? (
                      <>
                        <SelectInput
                          aria-label={`${label} start time`}
                          value={h.from}
                          onChange={(e) => setHours((all) => ({ ...all, [day]: { ...all[day]!, from: e.target.value } }))}
                        >
                          {TIMES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </SelectInput>
                        <SelectInput
                          aria-label={`${label} end time`}
                          value={h.to}
                          onChange={(e) => setHours((all) => ({ ...all, [day]: { ...all[day]!, to: e.target.value } }))}
                        >
                          {TIMES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </SelectInput>
                      </>
                    ) : (
                      <p className="text-xs text-ink-500 sm:col-span-2">Closed</p>
                    )}
                  </div>
                );
              })}
            </CardBody>
          </Card>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[0.8125rem] font-medium text-rose-600"
            >
              {error}
            </p>
          )}
          <div className="flex justify-end">
            <Button variant="magenta" size="md" disabled={busy} onClick={() => void save()}>
              <Save size={16} aria-hidden />
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * A therapist's own name and phone (plan §6.1): the name patients see, and the
 * number the practice reaches them on. Saved to the account, apart from the
 * directory profile above, so each has its own Save.
 */
function NameAndPhoneCard() {
  const { toast } = useToast();
  const refreshSession = useSessionRefresh();
  const account = useApi(api?.account ?? null);
  const saved = account.data?.account;
  const [form, setForm] = useState<{ name: string; phone: string } | null>(null);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (saved && !form) setForm({ name: saved.name, phone: saved.phone });
  }, [saved, form]);

  if (account.error) return <ErrorState message={account.error} onRetry={() => void account.refresh()} />;
  if (!saved || !form) return null;
  const dirty = form.name !== saved.name || form.phone !== saved.phone;

  const save = async () => {
    if (!api) return;
    // Only what changed: a phone, once given, can't be blanked; the name alone can change.
    const changes = {
      ...(form.name !== saved.name ? { name: form.name } : {}),
      ...(form.phone !== saved.phone ? { phone: form.phone } : {}),
    };
    const parsed = accountUpdateInputSchema.safeParse(changes);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0]) as "name" | "phone"] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { account: updated } = await api.updateAccount(parsed.data);
      setForm({ name: updated.name, phone: updated.phone });
      await account.refresh();
      await refreshSession?.();
      toast({ title: "Saved", body: "Patients see your name as you've written it.", tone: "success" });
    } catch (err) {
      if (!redirectIfSessionEnded(err)) toast({ title: "That didn't save", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Your name and phone"
        icon={<UserRound size={17} />}
        subtitle="Your name is on your listing and bookings; the practice uses the number to reach you"
      />
      <CardBody>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        >
          <TextInput
            name="accountName"
            label="Full name"
            autoComplete="name"
            icon={<User size={19} />}
            value={form.name}
            error={errors.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <TextInput
            name="accountPhone"
            label="Phone"
            type="tel"
            autoComplete="tel"
            icon={<Phone size={19} />}
            value={form.phone}
            error={errors.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <Button type="submit" variant="outline" size="md" disabled={busy || !dirty} className="sm:mb-0.5">
            {busy ? "Saving…" : "Save"}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
