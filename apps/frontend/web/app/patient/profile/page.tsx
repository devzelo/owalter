"use client";

import { useState } from "react";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Droplet,
  Ruler,
  Weight,
  AlertTriangle,
  Pill,
  Stethoscope,
  ShieldAlert,
  CreditCard,
  Edit3,
  Camera,
  Save,
  X,
  HeartPulse,
  FileText,
  Lock,
  Download,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";

import { PageHeading, Tabs, Progress } from "@owalter/ui/components/Bits";
import { TextInput, SelectInput, TextArea, Toggle } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { CURRENT_PATIENT } from "@/lib/data/people";
import { APPOINTMENTS } from "@/lib/data/clinical";
import { LivePatientProfile } from "@/components/portal/LivePatientProfile";
import { api } from "@/lib/api";
import { BRAND } from "@owalter/contracts";

export default function PatientProfilePage() {
  return api ? <LivePatientProfile /> : <DemoPatientProfile />;
}

/** The client-approved prototype, on sample data. */
function DemoPatientProfile() {
  const { toast } = useToast();
  const [tab, setTab] = useState("personal");
  const [editing, setEditing] = useState(false);

  const p = CURRENT_PATIENT;
  const completed = APPOINTMENTS.filter((a) => a.status === "completed").length;

  const save = () => {
    setEditing(false);
    toast({
      title: "Profile updated",
      body: "Changes are local to this demo session.",
      tone: "success",
    });
  };

  return (
    <>
      <PageHeading
        title="Profile"
        subtitle="Your personal, medical and emergency details"
        crumbs={[{ label: "Patient", href: "/patient" }, { label: "Profile" }]}
        action={
          editing ? (
            <>
              <Button variant="glass" size="md" onClick={() => setEditing(false)}>
                <X size={16} />
                Cancel
              </Button>
              <Button size="md" onClick={save}>
                <Save size={16} />
                Save changes
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="glass"
                size="md"
                onClick={() =>
                  toast({ title: "Export prepared", body: "A PDF of your record would download.", tone: "info" })
                }
              >
                <Download size={16} />
                Export record
              </Button>
              <Button size="md" onClick={() => setEditing(true)}>
                <Edit3 size={16} />
                Edit Profile
              </Button>
            </>
          )
        }
      />

      {/* Banner */}
      <Card className="mb-6 overflow-hidden">
        <div className="relative h-32 bg-cream-100 bg-[radial-gradient(60%_120%_at_92%_0%,color-mix(in_srgb,var(--accent)_16%,transparent),transparent_70%),radial-gradient(45%_110%_at_0%_100%,rgb(43_91_169/0.12),transparent_70%)] sm:h-36">
          {/* Light: the navy band is just above, and one dark block per view is enough */}
          <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-60" />
        </div>
        <CardBody className="pt-0">
          <div className="flex flex-wrap items-end gap-5">
            <div className="relative -mt-12">
              <Avatar name={p.name} size="2xl" className="ring-4 ring-white" />
              {editing && (
                <button
                  aria-label="Change photo"
                  className="absolute right-0 bottom-0 flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white ring-4 ring-white transition-transform hover:scale-110"
                >
                  <Camera size={15} />
                </button>
              )}
            </div>
            <div className="min-w-[11rem] flex-1">
              <h2 className="font-display text-2xl font-bold">{p.name}</h2>
              <p className="mt-1 text-sm text-ink-500">
                {p.age} years · {p.gender} · Patient since November 2025
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge tone="mint" dot>
                  Active care
                </Badge>
                <Badge tone="blue">Week 9 · Knee Rebuild</Badge>
                <Badge tone="neutral">{p.medicalAid}</Badge>
              </div>
            </div>
            <div className="grid w-full grid-cols-3 gap-3 sm:w-auto sm:gap-5">
              {[
                { v: String(completed), l: "Sessions" },
                { v: "68%", l: "Recovery" },
                { v: "92%", l: "Adherence" },
              ].map((s) => (
                <div key={s.l} className="text-center">
                  <p className="font-display text-2xl font-bold">{s.v}</p>
                  <p className="text-[0.6875rem] font-semibold text-ink-400">{s.l}</p>
                </div>
              ))}
            </div>
          </div>
        </CardBody>
      </Card>

      <Tabs
        variant="underline"
        className="mb-6"
        tabs={[
          { key: "personal", label: "Personal details" },
          { key: "medical", label: "Medical information" },
          { key: "emergency", label: "Emergency contact" },
          { key: "privacy", label: "Privacy settings" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {/* ------------------------------ Personal ------------------------------ */}
      {tab === "personal" && (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Card>
            <CardHeader title="Personal details" icon={<User size={17} />} />
            <CardBody>
              {editing ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInput label="Full name" defaultValue={p.name} icon={<User size={18} />} />
                  <TextInput label="Email" defaultValue={p.email} icon={<Mail size={18} />} />
                  <TextInput label="Phone" defaultValue={p.phone} icon={<Phone size={18} />} />
                  <TextInput label="Date of birth" defaultValue={p.dob} icon={<Calendar size={18} />} />
                  <SelectInput label="Gender" defaultValue={p.gender} icon={<User size={18} />}>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Non-binary</option>
                    <option>Prefer not to say</option>
                  </SelectInput>
                  <SelectInput label="Preferred language" icon={<User size={18} />}>
                    <option>English</option>
                    <option>Afrikaans</option>
                    <option>isiZulu</option>
                  </SelectInput>
                  <div className="sm:col-span-2">
                    <TextArea label="Home address" defaultValue={p.address} rows={2} />
                  </div>
                </div>
              ) : (
                <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                  {[
                    { k: "Full name", v: p.name, icon: User },
                    { k: "Email address", v: p.email, icon: Mail },
                    { k: "Phone number", v: p.phone, icon: Phone },
                    { k: "Date of birth", v: `${p.dob} (${p.age})`, icon: Calendar },
                    { k: "Gender", v: p.gender, icon: User },
                    { k: "Home address", v: p.address, icon: MapPin },
                  ].map((row) => (
                    <div key={row.k} className="relative min-h-9 min-w-0 pl-12">
                      <dt className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                        <span
                          aria-hidden
                          className="absolute top-0 left-0 flex h-9 w-9 items-center justify-center rounded-xl bg-ink-100 text-ink-500"
                        >
                          <row.icon size={16} />
                        </span>
                        {row.k}
                      </dt>
                      <dd className="mt-0.5 text-sm font-semibold text-ink-800">{row.v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </CardBody>
          </Card>

          <div className="min-w-0 space-y-5">
            <Card>
              <CardHeader title="Insurance" icon={<CreditCard size={17} />} />
              <CardBody>
                <div className="rounded-2xl bg-blue-950 p-5 text-white">
                  <p className="text-[0.6875rem] font-bold tracking-wider text-blue-200 uppercase">
                    Plan
                  </p>
                  <p className="mt-1 font-display text-lg font-bold text-white">
                    {p.medicalAid}
                  </p>
                  <p className="mt-4 font-mono text-sm tracking-widest text-blue-100">
                    {p.memberNo}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
                    <span className="text-blue-200">Policyholder</span>
                    <span className="font-semibold text-white">{p.name}</span>
                  </div>
                </div>
                <div className="mt-4 rounded-xl bg-mint-50 p-3.5">
                  <p className="text-[0.8125rem] font-bold text-mint-600">
                    Benefits available
                  </p>
                  <div className="mt-2">
                    <div className="flex justify-between text-xs text-ink-600">
                      <span>Physical Therapy · 14 of 20 used</span>
                      <span className="font-bold">6 left</span>
                    </div>
                    <Progress value={70} tone="mint" size="sm" className="mt-1.5" />
                  </div>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Profile completeness" icon={<FileText size={17} />} />
              <CardBody>
                <div className="flex items-end justify-between">
                  <span className="font-display text-3xl font-bold text-accent-ink">
                    86%
                  </span>
                  <span className="text-xs text-ink-500">2 items outstanding</span>
                </div>
                <Progress value={86} className="mt-2.5" />
                <ul className="mt-4 space-y-2 text-[0.8125rem] text-ink-500">
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    Add a profile photo
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    Upload your referral letter
                  </li>
                </ul>
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {/* ------------------------------- Medical ------------------------------ */}
      {tab === "medical" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Vitals & measurements" icon={<HeartPulse size={17} />} />
            <CardBody>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { icon: Droplet, v: p.bloodType, l: "Blood type", tone: "bg-rose-50 text-rose-500" },
                  { icon: Ruler, v: p.height, l: "Height", tone: "bg-blue-50 text-blue-600" },
                  { icon: Weight, v: p.weight, l: "Weight", tone: "bg-violet-50 text-violet-600" },
                  { icon: HeartPulse, v: "23.8", l: "BMI", tone: "bg-mint-50 text-mint-600" },
                ].map((m) => (
                  <div key={m.l} className="rounded-2xl border border-ink-100 p-4 text-center">
                    <span
                      className={`mx-auto flex h-9 w-9 items-center justify-center rounded-xl ${m.tone}`}
                    >
                      <m.icon size={16} />
                    </span>
                    <p className="mt-2.5 font-display text-base font-bold">{m.v}</p>
                    <p className="text-[0.6875rem] font-semibold text-ink-400">{m.l}</p>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Allergies" icon={<AlertTriangle size={17} />} />
            <CardBody>
              {editing ? (
                <TextInput
                  label="Known allergies (comma separated)"
                  defaultValue={p.allergies.join(", ")}
                  icon={<AlertTriangle size={18} />}
                />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {p.allergies.map((a) => (
                    <Badge key={a} tone="rose" dot>
                      {a}
                    </Badge>
                  ))}
                </div>
              )}
              <p className="mt-4 text-xs leading-relaxed text-ink-500">
                Allergies are shown to any clinician you book with, before your first
                session.
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Conditions" icon={<Stethoscope size={17} />} />
            <CardBody className="space-y-3">
              {p.conditions.map((c) => (
                <div
                  key={c}
                  className="flex items-center gap-3 rounded-xl border border-ink-100 p-3.5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <Stethoscope size={16} />
                  </span>
                  <span className="text-[0.8125rem] font-semibold text-ink-700">{c}</span>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Current medication" icon={<Pill size={17} />} />
            <CardBody className="space-y-3">
              {p.medications.map((m) => (
                <div
                  key={m}
                  className="flex items-center gap-3 rounded-xl border border-ink-100 p-3.5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                    <Pill size={16} />
                  </span>
                  <span className="text-[0.8125rem] font-semibold text-ink-700">{m}</span>
                </div>
              ))}
              <div className="rounded-xl bg-amber-50 p-3.5">
                <p className="text-xs leading-relaxed text-amber-800">
                  Tell your therapist before starting or stopping anything — some
                  medications change how you respond to loading.
                </p>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* ------------------------------ Emergency ----------------------------- */}
      {tab === "emergency" && (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <Card>
            <CardHeader
              title="Emergency contact"
              subtitle="Contacted only if we can't reach you and there's a clinical concern"
              icon={<ShieldAlert size={17} />}
            />
            <CardBody>
              {editing ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInput label="Full name" defaultValue={p.emergency.name} icon={<User size={18} />} />
                  <SelectInput label="Relationship" defaultValue={p.emergency.relation} icon={<User size={18} />}>
                    <option>Spouse</option>
                    <option>Parent</option>
                    <option>Sibling</option>
                    <option>Child</option>
                    <option>Friend</option>
                  </SelectInput>
                  <TextInput label="Phone" defaultValue={p.emergency.phone} icon={<Phone size={18} />} />
                  <TextInput label="Email" defaultValue={p.emergency.email} icon={<Mail size={18} />} />
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-5 rounded-2xl bg-ink-50 p-5">
                  <Avatar name={p.emergency.name} size="xl" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-bold">{p.emergency.name}</p>
                    <Badge tone="flame" className="mt-1">
                      {p.emergency.relation}
                    </Badge>
                    <div className="mt-3 space-y-1.5 text-sm">
                      <p className="flex items-center gap-2 text-ink-600">
                        <Phone size={14} className="text-ink-400" />
                        {p.emergency.phone}
                      </p>
                      <p className="flex items-center gap-2 text-ink-600">
                        <Mail size={14} className="text-ink-400" />
                        {p.emergency.email}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="In an emergency" icon={<AlertTriangle size={17} />} />
            <CardBody>
              <div className="rounded-2xl bg-rose-50 p-5">
                <p className="text-sm font-bold text-rose-700">
                  {BRAND} is not an emergency service
                </p>
                <p className="mt-2 text-[0.8125rem] leading-relaxed text-rose-600">
                  If you or someone else is at immediate risk, call your local emergency
                  number or go to the nearest emergency department. Do not wait for a
                  reply here.
                </p>
              </div>
              <div className="mt-4 space-y-2.5">
                {[
                  { l: "Emergency services", v: "10177 / 112" },
                  { l: "Netcare 911", v: "082 911" },
                  { l: "Suicide crisis line", v: "0800 567 567" },
                ].map((c) => (
                  <div
                    key={c.l}
                    className="flex items-center justify-between rounded-xl border border-ink-100 p-3.5"
                  >
                    <span className="text-[0.8125rem] font-semibold text-ink-700">{c.l}</span>
                    <span className="font-display text-sm font-bold text-rose-600">
                      {c.v}
                    </span>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* ------------------------------- Privacy ------------------------------ */}
      {tab === "privacy" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Who can see your record"
              subtitle="Access is role-based and every view is logged"
              icon={<Lock size={17} />}
            />
            <CardBody className="divide-y divide-ink-100">
              <Toggle
                label="Share progress with my care team"
                description="Therapists you've booked with can see exercise adherence and outcome scores."
                defaultOn
              />
              <Toggle
                label="Allow referral sharing"
                description="A therapist can pass your history to a colleague they refer you to."
                defaultOn
              />
              <Toggle
                label="Include me in anonymized research"
                description="De-identified outcome data helps improve program design. Never sold."
              />
              <Toggle
                label="Show my reviews publicly"
                description="Reviews you leave appear on therapist profiles under your first name."
                defaultOn
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Recent access log" icon={<FileText size={17} />} />
            <CardBody className="space-y-3">
              {[
                { who: "Dr. Orlando Walters", what: "Viewed exercise adherence", when: "Today · 08:41" },
                { who: "Dr. Priya Raghunath", what: "Viewed session notes", when: "Yesterday · 15:20" },
                { who: "Practice team", what: "Viewed billing details", when: "5 Feb · 14:02" },
                { who: "You", what: "Exported medical record", when: "2 Feb · 19:11" },
              ].map((l) => (
                <div key={l.when} className="flex items-start gap-3">
                  <Avatar name={l.who} size="xs" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.8125rem] font-bold">{l.who}</p>
                    <p className="text-xs text-ink-500">{l.what}</p>
                  </div>
                  <span className="shrink-0 text-[0.6875rem] font-semibold text-ink-400">
                    {l.when}
                  </span>
                </div>
              ))}
              <Button variant="outline" size="sm" fullWidth className="mt-2">
                View full access log
              </Button>
            </CardBody>
          </Card>
        </div>
      )}
    </>
  );
}
