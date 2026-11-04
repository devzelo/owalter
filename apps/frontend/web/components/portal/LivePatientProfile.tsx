"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Mail, Phone, Save, ShieldCheck, User } from "lucide-react";
import { accountUpdateInputSchema, type Account } from "@owalter/contracts";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { PageHeading } from "@owalter/ui/components/Bits";
import { SelectInput, TextInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { api } from "@/lib/api";
import { useSessionRefresh } from "@/lib/session";
import { apiErrorMessage, redirectIfSessionEnded, useApi } from "@/lib/use-api";

type Form = { name: string; phone: string; gender: string };
type Errors = Partial<Record<keyof Form, string>>;

const fromAccount = (a: Account): Form => ({ name: a.name, phone: a.phone, gender: a.gender ?? "" });

/**
 * A patient's profile, live (plan §6.1): the contact details the practice
 * uses to reach them. Clinical details stay with the therapist's records.
 */
export function LivePatientProfile() {
  const { toast } = useToast();
  const refreshSession = useSessionRefresh();
  const live = useApi(api?.account ?? null);
  const account = live.data?.account;
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  // The form starts from what's saved, never from defaults.
  useEffect(() => {
    if (account && !form) setForm(fromAccount(account));
  }, [account, form]);

  const dirty = Boolean(account && form && JSON.stringify(fromAccount(account)) !== JSON.stringify(form));

  const save = async () => {
    if (!api || !form || !account) return;
    // Only what changed: an account made before sign-up asked for a phone or
    // gender can still change its name. A phone, once given, can't be blanked.
    const saved = fromAccount(account);
    const changes = Object.fromEntries((Object.keys(form) as (keyof Form)[]).filter((k) => form[k] !== saved[k]).map((k) => [k, form[k]]));
    const parsed = accountUpdateInputSchema.safeParse(changes);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0]) as keyof Form] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { account: updated } = await api.updateAccount(parsed.data);
      setForm(fromAccount(updated));
      await live.refresh();
      await refreshSession?.();
      toast({ title: "Profile saved", tone: "success" });
    } catch (err) {
      if (!redirectIfSessionEnded(err)) toast({ title: "That didn't save", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeading
        title="Profile"
        subtitle="Your contact details. The practice uses them to reach you about your care."
        crumbs={[{ label: "Patient", href: "/patient" }, { label: "Profile" }]}
        action={
          form ? (
            <Button size="md" disabled={busy || !dirty} onClick={() => void save()}>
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
      ) : !account || !form ? (
        <Card>
          <LoadingState label="Loading your profile…" />
        </Card>
      ) : (
        <>
          {/* Who this is: light under the navy band (one dark block per view) */}
          <Card className="mb-6 overflow-hidden">
            <div className="relative h-24 bg-cream-100 bg-[radial-gradient(60%_120%_at_92%_0%,color-mix(in_srgb,var(--accent)_16%,transparent),transparent_70%),radial-gradient(45%_110%_at_0%_100%,rgb(43_91_169/0.12),transparent_70%)] sm:h-28">
              <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-60" />
            </div>
            <CardBody className="pt-0">
              <div className="flex flex-wrap items-end gap-5">
                <div className="-mt-10">
                  <Avatar name={account.name} size="2xl" className="ring-4 ring-white" />
                </div>
                <div className="min-w-[11rem] flex-1">
                  <h2 className="font-display text-2xl font-bold">{account.name}</h2>
                  <p className="mt-1 text-sm text-ink-500">
                    Patient since{" "}
                    {new Date(account.memberSince).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                  </p>
                </div>
                <Badge tone={account.mfaEnabled ? "mint" : "neutral"} dot>
                  {account.mfaEnabled ? "Two-step sign-in on" : "Two-step sign-in off"}
                </Badge>
              </div>
            </CardBody>
          </Card>

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <Card>
              <CardHeader title="Contact details" icon={<User size={17} />} />
              <CardBody>
                <form
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    void save();
                  }}
                  className="grid gap-4 sm:grid-cols-2"
                >
                  <TextInput
                    name="name"
                    label="Full name"
                    autoComplete="name"
                    icon={<User size={19} />}
                    value={form.name}
                    error={errors.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    wrapClassName="sm:col-span-2"
                  />
                  <TextInput
                    name="phone"
                    label="Phone"
                    type="tel"
                    autoComplete="tel"
                    icon={<Phone size={19} />}
                    value={form.phone}
                    error={errors.phone}
                    hint={account.phone ? undefined : "Add a number so the practice can reach you"}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                  <SelectInput
                    name="gender"
                    label="Gender"
                    value={form.gender}
                    error={errors.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  >
                    <option value="" disabled>
                      Select an option
                    </option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="non-binary">Non-binary</option>
                    <option value="self-describe">Prefer to self-describe</option>
                    <option value="undisclosed">Prefer not to say</option>
                  </SelectInput>
                  <TextInput
                    name="email"
                    label="Email"
                    type="email"
                    icon={<Mail size={19} />}
                    value={account.email}
                    readOnly
                    hint="You sign in with this address. To use a different one, contact the practice."
                    wrapClassName="sm:col-span-2"
                  />
                </form>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Your sign-in" icon={<ShieldCheck size={17} />} />
              <CardBody className="space-y-4">
                <p className="text-sm leading-relaxed text-ink-600">
                  Your password, two-step sign-in, the browsers signed in to your account and the emails we send you are
                  in Settings.
                </p>
                <Button href="/patient/settings" variant="outline" size="md" fullWidth>
                  Open Settings
                  <ArrowRight size={15} aria-hidden />
                </Button>
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
