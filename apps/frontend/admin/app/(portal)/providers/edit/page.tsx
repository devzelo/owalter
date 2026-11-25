"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Info, User } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { NOT_LISTED_LABELS, providerProfileInputSchema, type AdminProvider } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { TextArea, TextInput, Toggle } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

type Form = {
  title: string;
  location: string;
  education: string;
  experienceYears: string;
  languages: string;
  focusAreas: string;
  bio: string;
  acceptingPatients: boolean;
  listed: boolean;
};
type Errors = Partial<Record<keyof Form, string>>;

const fromProvider = (p: AdminProvider): Form => ({
  title: p.title,
  location: p.location,
  education: p.education,
  experienceYears: String(p.experienceYears),
  languages: p.languages.join(", "),
  focusAreas: p.focusAreas.join(", "),
  bio: p.bio,
  acceptingPatients: p.acceptingPatients,
  listed: p.listed,
});
const list = (v: string) =>
  v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
const STATUS = { pending: "Waiting for approval", approved: "Approved", rejected: "Rejected", suspended: "Suspended" } as const;

/**
 * One therapist's public profile (plan §7.1): correct what patients see, and
 * take them out of the directory or put them back. The therapist is told of
 * every change; hours, services and prices stay theirs.
 */
export default function ProviderEditorPage() {
  const { toast } = useToast();
  const [provider, setProvider] = useState<AdminProvider | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // `?id=` names the therapist. Read after load: no Suspense needed.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!api || !id) {
      setLoading(false);
      if (api) setError("No therapist chosen. Pick one from Providers.");
      return;
    }
    api
      .adminProvider(id)
      .then(({ provider: p }) => {
        setProvider(p);
        setForm(fromProvider(p));
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
        else setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      })
      .finally(() => setLoading(false));
  }, []);

  const set = (patch: Partial<Form>) => setForm((f) => (f ? { ...f, ...patch } : f));

  const save = async () => {
    if (!api || !provider || !form) return;
    const parsed = providerProfileInputSchema.safeParse({
      ...form,
      experienceYears: form.experienceYears.trim() === "" ? 0 : Number(form.experienceYears),
      languages: list(form.languages),
      focusAreas: list(form.focusAreas),
      // The version this form shows: if the therapist has saved since, the API refuses (QA F10).
      since: provider.updatedAt,
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0]) as keyof Form] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { provider: saved } = await api.adminUpdateProvider(provider.id, parsed.data);
      setProvider(saved);
      setForm(fromProvider(saved));
      toast({ title: "Saved", body: `${saved.name} is told in their notifications.`, tone: "success" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
      else toast({ title: "That didn't save", body: err instanceof ApiError ? err.message : "Please try again.", tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="text-sm text-ink-500">Opening…</p>;

  return (
    <>
      <Link href="/providers" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900">
        <ArrowLeft size={15} aria-hidden />
        All providers
      </Link>
      <PageHeading title={provider?.name ?? "Provider"} subtitle={provider ? `${provider.discipline || "Therapist"} · ${STATUS[provider.status]}` : undefined} />

      {error || !provider || !form ? (
        <Card>
          <p role="alert" className="p-6 text-sm text-rose-700">{error ?? "Therapist not found."}</p>
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <Card className="min-w-0">
            <CardHeader title="Public profile" icon={<User size={17} />} subtitle="What patients see in the directory and when booking" />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <TextInput name="title" label="Title" placeholder="Physical Therapist" maxLength={120} value={form.title} error={errors.title} onChange={(e) => set({ title: e.target.value })} />
              <TextInput name="location" label="Location" maxLength={160} value={form.location} error={errors.location} onChange={(e) => set({ location: e.target.value })} />
              <TextInput name="education" label="Education" maxLength={200} value={form.education} error={errors.education} onChange={(e) => set({ education: e.target.value })} />
              <TextInput
                name="experienceYears"
                label="Years of experience"
                type="number"
                inputMode="numeric"
                min={0}
                max={70}
                value={form.experienceYears}
                error={errors.experienceYears}
                onChange={(e) => set({ experienceYears: e.target.value })}
              />
              <TextInput name="languages" label="Languages" hint="Separate with commas" value={form.languages} error={errors.languages} onChange={(e) => set({ languages: e.target.value })} />
              <TextInput name="focusAreas" label="Focus areas" hint="Separate with commas" value={form.focusAreas} error={errors.focusAreas} onChange={(e) => set({ focusAreas: e.target.value })} />
              <div className="sm:col-span-2">
                <TextArea name="bio" label="About" rows={6} maxLength={2000} value={form.bio} error={errors.bio} onChange={(e) => set({ bio: e.target.value })} />
              </div>
            </CardBody>
          </Card>

          <aside className="min-w-0 space-y-6">
            <Card>
              <CardHeader
                title="Booking"
                action={
                  provider.notListedBecause.length === 0 ? (
                    <Badge tone="mint" dot>
                      Bookable
                    </Badge>
                  ) : (
                    <Badge tone="amber" dot>
                      Not bookable
                    </Badge>
                  )
                }
              />
              <CardBody className="space-y-1">
                {provider.notListedBecause.length > 0 && (
                  <ul className="mb-2 space-y-1 text-xs text-amber-700">
                    {provider.notListedBecause.map((r) => (
                      <li key={r}>{NOT_LISTED_LABELS[r]}</li>
                    ))}
                  </ul>
                )}
                <Toggle
                  label="In the directory"
                  description="Off: patients can't find or book them. They keep their account and appointments."
                  checked={form.listed}
                  onChange={(listed) => set({ listed })}
                />
                <Toggle
                  label="Taking new patients"
                  description="Usually the therapist's own choice, in their Profile."
                  checked={form.acceptingPatients}
                  onChange={(acceptingPatients) => set({ acceptingPatients })}
                />
                <Button variant="magenta" size="md" fullWidth className="mt-3" disabled={busy} onClick={() => void save()}>
                  {busy ? "Saving…" : "Save"}
                </Button>
              </CardBody>
            </Card>
            <p className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-500">
              <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
              The therapist is told of each change in their notifications. Approving or suspending the account is in Users.
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
