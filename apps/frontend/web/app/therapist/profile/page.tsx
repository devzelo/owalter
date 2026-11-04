"use client";

import { useState } from "react";
import {
  User,
  Mail,
  Phone,
  MapPin,
  BadgeCheck,
  GraduationCap,
  Languages,
  Clock,
  Star,
  Edit3,
  Camera,
  Save,
  X,
  Briefcase,
  ShieldCheck,
  Award,
  Eye,
  Video,
  Home,
  Stethoscope,
  DollarSign,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { PageHeading, Tabs, Rating, Progress } from "@owalter/ui/components/Bits";
import { TextInput, SelectInput, TextArea, Toggle } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { PractitionerPhoto } from "@/components/brand/PractitionerPhoto";
import { LiveTherapistProfile } from "@/components/portal/LiveTherapistProfile";
import { api } from "@/lib/api";
import { CURRENT_THERAPIST, THERAPISTS } from "@/lib/data/people";

const REVIEWS = [
  { name: "Omar H.", stars: 5, when: "3 days ago", text: "Direct, patient and never rushed a session. My range of motion is up 18 degrees since October." },
  { name: "Sofia L.", stars: 5, when: "1 week ago", text: "Explained exactly why each exercise mattered, which is the reason I actually did them." },
  { name: "Jordan M.", stars: 5, when: "2 weeks ago", text: "First physio who looked at what I did between sessions rather than just asking me to remember." },
  { name: "Grace M.", stars: 4, when: "3 weeks ago", text: "Very thorough. Would have liked slightly longer sessions but the plan itself was excellent." },
];

const CREDENTIALS = [
  { title: "Doctor of Physical Therapy", org: "DPT", year: "—", verified: true },
  { title: "State licensure — Physical Therapy", org: "Licensed practicing provider, 15+ years", year: "Current", verified: true },
  { title: "Manual therapy", org: "Clinical practice", year: "—", verified: true },
  { title: "Movement analysis", org: "Clinical practice", year: "—", verified: true },
  { title: "Professional liability cover", org: "On file with the practice", year: "Current", verified: true },
];

export default function TherapistProfilePage() {
  return api ? <LiveTherapistProfile /> : <DemoTherapistProfile />;
}

function DemoTherapistProfile() {
  const { toast } = useToast();
  const [tab, setTab] = useState("profile");
  const [editing, setEditing] = useState(false);

  const t = THERAPISTS[0];

  return (
    <>
      <PageHeading
        title="Profile"
        subtitle="How patients see you, and the credentials behind it"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Profile" }]}
        action={
          editing ? (
            <>
              <Button variant="glass" size="md" onClick={() => setEditing(false)}>
                <X size={16} />
                Cancel
              </Button>
              <Button
                variant="magenta"
                size="md"
                onClick={() => {
                  setEditing(false);
                  toast({ title: "Profile updated", body: "Changes are local to this demo.", tone: "success" });
                }}
              >
                <Save size={16} />
                Save changes
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="glass"
                size="md"
                onClick={() => toast({ title: "Opening public preview", body: "This is how patients see your profile.", tone: "info" })}
              >
                <Eye size={16} />
                Public preview
              </Button>
              <Button variant="magenta" size="md" onClick={() => setEditing(true)}>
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
              <PractitionerPhoto size="2xl" className="ring-4 ring-white" />
              {editing && (
                <button
                  aria-label="Change photo"
                  className="absolute right-0 bottom-0 flex h-9 w-9 items-center justify-center rounded-full bg-magenta-500 text-white ring-4 ring-white transition-transform hover:scale-110"
                >
                  <Camera size={15} />
                </button>
              )}
            </div>
            <div className="min-w-[11rem] flex-1">
              <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
                {CURRENT_THERAPIST.name}
                <BadgeCheck size={20} className="text-mint-500" />
              </h2>
              <p className="mt-1 text-sm text-ink-500">{CURRENT_THERAPIST.title}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Rating value={t.rating} count={t.reviews} />
                <Badge tone="mint" dot>
                  Verified
                </Badge>
                <Badge tone="blue">Accepting patients</Badge>
              </div>
            </div>
            <div className="grid w-full grid-cols-3 gap-3 sm:w-auto sm:gap-5">
              {[
                { v: String(t.patients), l: "Patients" },
                { v: `${t.experience}y`, l: "Experience" },
                { v: `$${t.rate}`, l: "Per session" },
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
          { key: "profile", label: "Public profile" },
          { key: "credentials", label: "Credentials" },
          { key: "practice", label: "Practice & rates" },
          { key: "reviews", label: "Reviews", count: t.reviews },
        ]}
        value={tab}
        onChange={setTab}
      />

      {/* ------------------------------- Profile ------------------------------ */}
      {tab === "profile" && (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Card>
            <CardHeader title="Public profile" subtitle="What patients read before booking" icon={<User size={17} />} />
            <CardBody>
              {editing ? (
                <div className="min-w-0 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextInput label="Display name" defaultValue={CURRENT_THERAPIST.name} icon={<User size={18} />} />
                    <TextInput label="Professional title" defaultValue={CURRENT_THERAPIST.title} icon={<Briefcase size={18} />} />
                    <TextInput label="Email" defaultValue={CURRENT_THERAPIST.email} icon={<Mail size={18} />} />
                    <TextInput label="Practice phone" defaultValue={CURRENT_THERAPIST.phone} icon={<Phone size={18} />} />
                  </div>
                  <TextArea label="About you" rows={5} defaultValue={t.bio} />
                  <TextInput label="Focus areas (comma separated)" defaultValue={t.focusAreas.join(", ")} />
                  <TextInput label="Languages (comma separated)" defaultValue={t.languages.join(", ")} icon={<Languages size={18} />} />
                </div>
              ) : (
                <>
                  <h3 className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                    About
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-600">{t.bio}</p>

                  <h3 className="mt-6 text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                    Focus areas
                  </h3>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {t.focusAreas.map((f) => (
                      <Badge key={f} tone="magenta">
                        {f}
                      </Badge>
                    ))}
                  </div>

                  <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                    {[
                      { k: "Email", v: CURRENT_THERAPIST.email, icon: Mail },
                      { k: "Practice phone", v: CURRENT_THERAPIST.phone, icon: Phone },
                      { k: "Practice", v: CURRENT_THERAPIST.practice, icon: MapPin },
                      { k: "Languages", v: t.languages.join(", "), icon: Languages },
                      { k: "In practice since", v: CURRENT_THERAPIST.since, icon: Clock },
                      { k: "Registration", v: CURRENT_THERAPIST.license, icon: BadgeCheck },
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
                </>
              )}
            </CardBody>
          </Card>

          <div className="min-w-0 space-y-5">
            <Card>
              <CardHeader title="Profile strength" icon={<Award size={17} />} />
              <CardBody>
                <div className="flex items-end justify-between">
                  <span className="font-display text-3xl font-bold text-magenta-600">94%</span>
                  <span className="text-xs text-ink-500">Excellent</span>
                </div>
                <Progress value={94} tone="magenta" className="mt-2.5" />
                <p className="mt-3 text-xs leading-relaxed text-ink-500">
                  Profiles above 90% appear higher in patient search. Add a short intro
                  video to reach 100%.
                </p>
                <Button variant="outline" size="sm" fullWidth className="mt-4">
                  Record intro video
                </Button>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Visibility" icon={<Eye size={17} />} />
              <CardBody className="divide-y divide-ink-100">
                <Toggle label="Show in patient search" description="Your profile is discoverable to new patients." defaultOn />
                <Toggle label="Accepting new patients" description="Turn off to show a waitlist badge instead." defaultOn />
                <Toggle label="Show session rate publicly" description="Patients see your fee before booking." defaultOn />
                <Toggle label="Display reviews" description="Show patient reviews on your public profile." defaultOn />
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {/* ----------------------------- Credentials ---------------------------- */}
      {tab === "credentials" && (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Card>
            <CardHeader
              title="Qualifications & registrations"
              subtitle="Re-verified annually against the professional council"
              icon={<GraduationCap size={17} />}
            />
            <CardBody className="space-y-3">
              {CREDENTIALS.map((c) => (
                <div
                  key={c.title}
                  className="flex items-start gap-4 rounded-2xl border border-ink-100 p-4"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mint-50 text-mint-600">
                    <BadgeCheck size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.9375rem] font-bold">{c.title}</p>
                    <p className="mt-0.5 text-xs text-ink-500">{c.org}</p>
                    <p className="mt-1 text-[0.6875rem] font-semibold text-ink-400">{c.year}</p>
                  </div>
                  {c.verified && (
                    <Badge tone="mint" dot>
                      Verified
                    </Badge>
                  )}
                </div>
              ))}
              <Button variant="outline" size="md" fullWidth>
                <GraduationCap size={15} />
                Add a qualification
              </Button>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Verification status" icon={<ShieldCheck size={17} />} />
            <CardBody>
              <div className="rounded-2xl bg-mint-50 p-5 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-500 text-white">
                  <ShieldCheck size={26} />
                </span>
                <p className="mt-4 font-display text-lg font-bold text-mint-600">
                  Fully verified
                </p>
                <p className="mt-2 text-xs leading-relaxed text-ink-600">
                  Your registration, qualifications and indemnity cover are all current.
                  Next re-verification is due January 2027.
                </p>
              </div>
              <div className="mt-4 space-y-2.5">
                {[
                  { l: "Council registration", v: "Current" },
                  { l: "Qualifications", v: "4 verified" },
                  { l: "Indemnity cover", v: "Valid to Dec 2026" },
                  { l: "Background check", v: "Cleared Jan 2026" },
                ].map((r) => (
                  <div
                    key={r.l}
                    className="flex items-center justify-between rounded-xl border border-ink-100 p-3"
                  >
                    <span className="text-[0.8125rem] text-ink-600">{r.l}</span>
                    <span className="text-xs font-bold text-mint-600">{r.v}</span>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* ------------------------------ Practice ------------------------------ */}
      {tab === "practice" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Session types & rates" icon={<DollarSign size={17} />} />
            <CardBody className="space-y-3">
              {[
                { icon: Stethoscope, name: "In-person session", dur: "45 min", rate: 95, on: true },
                { icon: Video, name: "Video consultation", dur: "30 min", rate: 70, on: true },
                { icon: BadgeCheck, name: "Initial assessment", dur: "60 min", rate: 130, on: true },
                { icon: Home, name: "Home visit", dur: "60 min", rate: 140, on: true },
              ].map((s) => (
                <div
                  key={s.name}
                  className="flex items-center gap-3.5 rounded-2xl border border-ink-100 p-4"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-magenta-50 text-magenta-600">
                    <s.icon size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.875rem] font-bold">{s.name}</p>
                    <p className="text-xs text-ink-500">{s.dur}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-lg font-bold">${s.rate}</p>
                  </div>
                  <Toggle defaultOn={s.on} />
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Availability" icon={<Clock size={17} />} />
            <CardBody className="space-y-3">
              {[
                { day: "Monday", hours: "07:00 – 17:00", on: true },
                { day: "Tuesday", hours: "07:00 – 17:00", on: true },
                { day: "Wednesday", hours: "07:00 – 17:00", on: true },
                { day: "Thursday", hours: "07:00 – 17:00", on: true },
                { day: "Friday", hours: "07:00 – 13:00", on: true },
                { day: "Saturday", hours: "08:00 – 17:00", on: true },
                { day: "Sunday", hours: "Closed", on: false },
              ].map((d) => (
                <div
                  key={d.day}
                  className="flex items-center gap-4 rounded-xl border border-ink-100 p-3.5"
                >
                  <span className="w-24 shrink-0 text-[0.8125rem] font-bold">{d.day}</span>
                  <span className="flex-1 text-xs text-ink-500">{d.hours}</span>
                  <Toggle defaultOn={d.on} />
                </div>
              ))}
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Booking rules" icon={<Briefcase size={17} />} />
            <CardBody>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <SelectInput label="Buffer between sessions" defaultValue="15">
                  <option value="0">No buffer</option>
                  <option value="10">10 minutes</option>
                  <option value="15">15 minutes</option>
                  <option value="30">30 minutes</option>
                </SelectInput>
                <SelectInput label="Cancellation window" defaultValue="24">
                  <option value="12">12 hours</option>
                  <option value="24">24 hours</option>
                  <option value="48">48 hours</option>
                </SelectInput>
                <SelectInput label="Advance booking limit" defaultValue="8">
                  <option value="4">4 weeks</option>
                  <option value="8">8 weeks</option>
                  <option value="12">12 weeks</option>
                </SelectInput>
                <SelectInput label="Home visit radius" defaultValue="20">
                  <option value="10">10 km</option>
                  <option value="20">20 km</option>
                  <option value="35">35 km</option>
                </SelectInput>
              </div>
              <div className="mt-5 divide-y divide-ink-100">
                <Toggle label="Auto-accept booking requests" description="Requests from existing patients are confirmed without your review." defaultOn />
                <Toggle label="Enable waitlist" description="Cancelled slots are automatically offered to waiting patients." defaultOn />
                <Toggle label="Charge for late cancellations" description="Apply 50% of the session fee inside the cancellation window." />
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* ------------------------------- Reviews ------------------------------ */}
      {tab === "reviews" && (
        <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
          <Card>
            <CardHeader title="Patient reviews" subtitle={`${t.reviews} reviews · ${t.rating} average`} icon={<Star size={17} />} />
            <CardBody className="min-w-0 space-y-4">
              {REVIEWS.map((r) => (
                <div key={r.name} className="rounded-2xl border border-ink-100 p-5">
                  <div className="flex items-center gap-3">
                    <Avatar name={r.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.8125rem] font-bold">{r.name}</p>
                      <p className="text-[0.6875rem] text-ink-400">{r.when}</p>
                    </div>
                    <span className="flex shrink-0 gap-0.5">
                      {Array.from({ length: r.stars }).map((_, i) => (
                        <Star key={i} size={13} className="fill-amber-500 text-amber-500" />
                      ))}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink-600">{r.text}</p>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Rating breakdown" icon={<Star size={17} />} />
            <CardBody>
              <div className="text-center">
                <p className="font-display text-5xl font-bold">{t.rating}</p>
                <div className="mt-2 flex justify-center">
                  <Rating value={t.rating} size={16} />
                </div>
                <p className="mt-1.5 text-xs text-ink-500">{t.reviews} reviews</p>
              </div>
              <div className="mt-6 space-y-2.5">
                {[
                  { stars: 5, pct: 88 },
                  { stars: 4, pct: 9 },
                  { stars: 3, pct: 2 },
                  { stars: 2, pct: 1 },
                  { stars: 1, pct: 0 },
                ].map((r) => (
                  <div key={r.stars} className="flex items-center gap-2.5">
                    <span className="w-3 text-xs font-bold text-ink-500">{r.stars}</span>
                    <Star size={11} className="fill-amber-500 text-amber-500" />
                    <Progress value={r.pct} tone="flame" size="sm" className="flex-1" />
                    <span className="w-8 text-right text-[0.6875rem] font-semibold text-ink-400">
                      {r.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </>
  );
}
