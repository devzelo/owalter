"use client";

import { useState } from "react";
import {
  Bell,
  Lock,
  Globe,
  CreditCard,
  Palette,
  Smartphone,
  Trash2,
  Download,
  Key,
  ShieldCheck,
  LogOut,
  Monitor,
  CheckCircle2,
  Save,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Modal } from "@owalter/ui/components/Modal";
import { PageHeading, Tabs } from "@owalter/ui/components/Bits";
import { TextInput, PasswordInput, SelectInput, Toggle } from "@owalter/ui/components/Field";
import { Table, Tr, Td } from "@owalter/ui/components/Table";
import { useToast } from "@owalter/ui/components/Toast";
import { cn } from "@owalter/ui/lib/utils";

const SESSIONS = [
  { device: "MacBook Pro · Chrome", location: "Pembroke Pines, ZA", when: "Active now", current: true },
  { device: "iPhone 15 · Owalter app", location: "Pembroke Pines, ZA", when: "2 hours ago", current: false },
  { device: "iPad Air · Safari", location: "Cape Town, ZA", when: "4 days ago", current: false },
];

export function SettingsPage({
  role,
  accent,
}: {
  role: "patient" | "therapist";
  accent: "flame" | "magenta";
}) {
  const { toast } = useToast();
  const [tab, setTab] = useState("account");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [twoFactor, setTwoFactor] = useState(false);

  const primary = accent === "flame" ? "primary" : "magenta";

  return (
    <>
      <PageHeading
        title="Settings"
        subtitle="Account, notifications, privacy and billing preferences"
        crumbs={[
          { label: role === "patient" ? "Patient" : "Therapist", href: `/${role}` },
          { label: "Settings" },
        ]}
        action={
          <Button
            size="md"
            variant={primary}
            onClick={() =>
              toast({
                title: "Preferences saved",
                body: "Changes are local to this demo session.",
                tone: "success",
              })
            }
          >
            <Save size={16} />
            Save changes
          </Button>
        }
      />

      <Tabs
        variant="underline"
        className="mb-6"
        tabs={[
          { key: "account", label: "Account" },
          { key: "notifications", label: "Notifications" },
          { key: "privacy", label: "Privacy & security" },
          { key: "billing", label: "Billing" },
          { key: "preferences", label: "Preferences" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {/* ------------------------------- Account ------------------------------ */}
      {tab === "account" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Account details" icon={<Key size={17} />} />
            <CardBody className="min-w-0 space-y-4">
              <TextInput
                label="Email address"
                defaultValue={
                  role === "patient" ? "jordan.meyer@example.com" : "orlando@orlandowalters.com"
                }
                hint="Used for sign-in and all account notices"
              />
              <TextInput
                label="Phone number"
                type="tel"
                autoComplete="tel"
                defaultValue={role === "patient" ? "(954) 555-0142" : "(954) 648-3977"}
              />
              <SelectInput label="Time zone" defaultValue="America/New_York">
                <option value="America/New_York">Eastern Time (ET)</option>
                <option value="America/Chicago">Central Time (CT)</option>
                <option value="America/Denver">Mountain Time (MT)</option>
                <option value="America/Los_Angeles">Pacific Time (PT)</option>
              </SelectInput>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Change password" icon={<Lock size={17} />} />
            <CardBody className="min-w-0 space-y-4">
              <PasswordInput label="Current password" placeholder="••••••••" />
              <PasswordInput label="New password" placeholder="At least 8 characters" />
              <PasswordInput label="Confirm new password" placeholder="Repeat it" />
              <Button
                variant="outline"
                size="md"
                fullWidth
                onClick={() =>
                  toast({
                    title: "Password updated",
                    body: "Nothing was actually changed — this is a demo.",
                    tone: "success",
                  })
                }
              >
                Update password
              </Button>
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader
              title="Danger zone"
              subtitle="These actions cannot be undone"
              icon={<Trash2 size={17} />}
            />
            <CardBody className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink-100 p-4">
                <div>
                  <p className="text-[0.9375rem] font-bold">Export all my data</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-500">
                    A complete archive of your records, notes and messages as JSON and PDF.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => toast({ title: "Export queued", body: "You'd get an email when it's ready.", tone: "info" })}
                >
                  <Download size={15} />
                  Request export
                </Button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
                <div>
                  <p className="text-[0.9375rem] font-bold text-rose-700">Delete my account</p>
                  <p className="mt-1 text-xs leading-relaxed text-rose-600">
                    Permanently removes your profile. Clinical records are retained for the
                    statutory period, then destroyed.
                  </p>
                </div>
                <Button variant="danger" size="md" onClick={() => setDeleteOpen(true)}>
                  <Trash2 size={15} />
                  Delete account
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* ---------------------------- Notifications --------------------------- */}
      {tab === "notifications" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Email notifications" icon={<Bell size={17} />} />
            <CardBody className="divide-y divide-ink-100">
              <Toggle label="Appointment reminders" description="24 hours and 1 hour before each session." defaultOn />
              <Toggle label="New messages" description="When someone in your care team replies." defaultOn />
              <Toggle label="Program updates" description="When a plan is assigned or changed." defaultOn />
              <Toggle label="Billing and claims" description="Invoices, receipts and insurance claim updates." defaultOn />
              <Toggle label="Product news" description="Occasional updates. No more than monthly." />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Push notifications" icon={<Smartphone size={17} />} />
            <CardBody className="divide-y divide-ink-100">
              <Toggle label="Session starting soon" description="A nudge 45 minutes before you're due." defaultOn />
              <Toggle
                label={role === "patient" ? "Daily exercise reminder" : "Daily schedule summary"}
                description={
                  role === "patient"
                    ? "One reminder at the time you usually train."
                    : "Your day's list, sent at 06:45."
                }
                defaultOn
              />
              <Toggle label="Message alerts" description="Instant push when a message arrives." defaultOn />
              <Toggle label="Weekly progress summary" description="Sunday evening recap of the week." defaultOn />
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Quiet hours" subtitle="Non-urgent notifications are held until morning" icon={<Bell size={17} />} />
            <CardBody>
              <div className="grid gap-4 sm:grid-cols-3">
                <SelectInput label="Quiet from" defaultValue="21:00">
                  {["20:00", "21:00", "22:00", "23:00"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </SelectInput>
                <SelectInput label="Quiet until" defaultValue="06:30">
                  {["05:30", "06:00", "06:30", "07:00"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </SelectInput>
                <SelectInput label="Applies on" defaultValue="Every day">
                  <option>Every day</option>
                  <option>Weekdays only</option>
                  <option>Weekends only</option>
                </SelectInput>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* ------------------------------- Privacy ------------------------------ */}
      {tab === "privacy" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Two-factor authentication" icon={<ShieldCheck size={17} />} />
            <CardBody>
              <div
                className={cn(
                  "rounded-2xl p-5",
                  twoFactor ? "bg-mint-50" : "bg-amber-50",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      twoFactor ? "bg-mint-500 text-white" : "bg-amber-500 text-white",
                    )}
                  >
                    <ShieldCheck size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-[0.9375rem] font-bold",
                        twoFactor ? "text-mint-600" : "text-amber-600",
                      )}
                    >
                      {twoFactor ? "Two-factor is on" : "Two-factor is off"}
                    </p>
                    <p
                      className={cn(
                        "mt-1 text-xs leading-relaxed",
                        twoFactor ? "text-mint-600" : "text-amber-700",
                      )}
                    >
                      {twoFactor
                        ? "You'll be asked for a code from your authenticator app each time you sign in on a new device."
                        : "Add a second step at sign-in. Strongly recommended for accounts holding clinical records."
                        }
                    </p>
                  </div>
                </div>
                <Button
                  variant={twoFactor ? "outline" : primary}
                  size="md"
                  fullWidth
                  className="mt-4"
                  onClick={() => {
                    setTwoFactor((v) => !v);
                    toast({
                      title: twoFactor ? "Two-factor disabled" : "Two-factor enabled",
                      tone: twoFactor ? "warning" : "success",
                    });
                  }}
                >
                  {twoFactor ? "Turn off" : "Enable two-factor"}
                </Button>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Data & privacy" icon={<Lock size={17} />} />
            <CardBody className="divide-y divide-ink-100">
              <Toggle label="Allow analytics cookies" description="Public website only. Portal pages are never tracked." defaultOn />
              <Toggle label="Personalized recommendations" description="Suggest programs based on your history." defaultOn />
              <Toggle label="Anonymized research participation" description="De-identified outcome data only. Never sold." />
              <SelectInput
                label="Data residency"
                defaultValue="us"
                hint="Health information is stored in US regions only, as required by HIPAA."
                wrapClassName="pt-4"
                disabled
              >
                <option value="us">United States (N. Virginia)</option>
              </SelectInput>
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader
              title="Active sessions"
              subtitle="Devices currently signed in to your account"
              icon={<Monitor size={17} />}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toast({ title: "Other devices signed out", tone: "success" })}
                >
                  <LogOut size={14} />
                  Sign out everywhere else
                </Button>
              }
            />
            <Table head={["Device", "Location", "Last active", ""]}>
              {SESSIONS.map((s) => (
                <Tr key={s.device}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-500">
                        {s.device.includes("iPhone") ? (
                          <Smartphone size={15} />
                        ) : (
                          <Monitor size={15} />
                        )}
                      </span>
                      <div>
                        <p className="font-semibold text-ink-900">{s.device}</p>
                        {s.current && (
                          <Badge tone="mint" dot className="mt-1">
                            This device
                          </Badge>
                        )}
                      </div>
                    </div>
                  </Td>
                  <Td>{s.location}</Td>
                  <Td>{s.when}</Td>
                  <Td className="text-right">
                    {!s.current && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toast({ title: "Device signed out", body: s.device, tone: "success" })}
                      >
                        Sign out
                      </Button>
                    )}
                  </Td>
                </Tr>
              ))}
            </Table>
          </Card>
        </div>
      )}

      {/* ------------------------------- Billing ------------------------------ */}
      {tab === "billing" && (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <Card>
            <CardHeader title="Payment methods" icon={<CreditCard size={17} />} />
            <CardBody className="space-y-3">
              {[
                { brand: "Visa", last4: "4471", exp: "08/28", primary: true },
                { brand: "Mastercard", last4: "9920", exp: "02/27", primary: false },
              ].map((c) => (
                <div
                  key={c.last4}
                  className={cn(
                    "flex items-center gap-4 rounded-2xl border p-4",
                    c.primary ? "border-flame-200 bg-flame-50/50" : "border-ink-100",
                  )}
                >
                  <span className="flex h-11 w-14 shrink-0 items-center justify-center rounded-lg bg-ink-900 text-[0.6875rem] font-bold text-white">
                    {c.brand.toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">•••• •••• •••• {c.last4}</p>
                    <p className="text-xs text-ink-500">Expires {c.exp}</p>
                  </div>
                  {c.primary ? (
                    <Badge tone="flame">Primary</Badge>
                  ) : (
                    <Button variant="ghost" size="sm">
                      Make primary
                    </Button>
                  )}
                </div>
              ))}
              <Button variant="outline" size="md" fullWidth>
                <CreditCard size={15} />
                Add payment method
              </Button>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={role === "patient" ? "Insurance" : "Payout account"}
              icon={<ShieldCheck size={17} />}
            />
            <CardBody className="min-w-0 space-y-4">
              {role === "patient" ? (
                <>
                  <SelectInput label="Insurance plan" defaultValue="plan-a">
                    <option value="plan-a">Insurance Plan A (demo)</option>
                    <option value="plan-b">Insurance Plan B (demo)</option>
                    <option value="plan-c">Insurance Plan C (demo)</option>
                    <option value="none">No insurance on file</option>
                  </SelectInput>
                  <TextInput label="Membership number" defaultValue="DH-8842-1190" />
                  <SelectInput label="Plan" defaultValue="classic">
                    <option value="classic">Classic Saver</option>
                    <option value="essential">Essential Saver</option>
                    <option value="executive">Executive</option>
                  </SelectInput>
                  <div className="rounded-xl bg-mint-50 p-3.5">
                    <p className="flex items-center gap-1.5 text-[0.8125rem] font-bold text-mint-600">
                      <CheckCircle2 size={14} />
                      Verified with insurer
                    </p>
                    <p className="mt-1 text-xs text-ink-600">
                      Eligible sessions are submitted automatically.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <TextInput label="Account holder" defaultValue="A Mokoena" />
                  <SelectInput label="Bank" defaultValue="fnb">
                    <option value="fnb">First National Bank</option>
                    <option value="standard">Standard Bank</option>
                    <option value="absa">Absa</option>
                  </SelectInput>
                  <TextInput label="Account number" defaultValue="•••• •••• 4471" />
                  <SelectInput label="Payout frequency" defaultValue="fortnightly">
                    <option value="weekly">Weekly (Fridays)</option>
                    <option value="fortnightly">Fortnightly</option>
                    <option value="monthly">Monthly (1st)</option>
                  </SelectInput>
                </>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {/* ----------------------------- Preferences ---------------------------- */}
      {tab === "preferences" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Language & region" icon={<Globe size={17} />} />
            <CardBody className="min-w-0 space-y-4">
              <SelectInput label="Interface language" defaultValue="en">
                <option value="en">English</option>
                <option value="af">Afrikaans</option>
                <option value="zu">isiZulu</option>
                <option value="xh">isiXhosa</option>
                <option value="st">Sesotho</option>
              </SelectInput>
              <SelectInput label="Date format" defaultValue="dmy">
                <option value="dmy">DD/MM/YYYY</option>
                <option value="mdy">MM/DD/YYYY</option>
                <option value="ymd">YYYY-MM-DD</option>
              </SelectInput>
              <SelectInput label="Units" defaultValue="imperial">
                <option value="metric">Metric (kg, cm)</option>
                <option value="imperial">Imperial (lb, in)</option>
              </SelectInput>
              <SelectInput label="Currency" defaultValue="usd">
                <option value="usd">US Dollar ($)</option>
              </SelectInput>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Appearance & accessibility" icon={<Palette size={17} />} />
            <CardBody>
              <p className="mb-2.5 text-[0.8125rem] font-semibold text-ink-700">Theme</p>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { k: "light", label: "Light", cls: "bg-white border-ink-200" },
                  { k: "dark", label: "Dark", cls: "bg-ink-900 border-ink-800" },
                  { k: "system", label: "System", cls: "bg-gradient-to-br from-white to-ink-900 border-ink-300" },
                ].map((t, i) => (
                  <label
                    key={t.k}
                    className="group cursor-pointer rounded-2xl border-2 border-ink-100 p-3 text-center transition-all has-[:checked]:border-flame-500 has-[:checked]:bg-flame-50"
                  >
                    <input type="radio" name="theme" defaultChecked={i === 0} className="sr-only" />
                    <span className={cn("mx-auto block h-12 w-full rounded-lg border", t.cls)} />
                    <span className="mt-2 block text-[0.75rem] font-bold text-ink-700">
                      {t.label}
                    </span>
                  </label>
                ))}
              </div>

              <div className="mt-5 divide-y divide-ink-100">
                <Toggle label="Reduce motion" description="Minimise animations and transitions throughout." />
                <Toggle label="Larger text" description="Increase base font size across the interface." />
                <Toggle label="High contrast" description="Stronger borders and text contrast." />
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* Delete confirmation */}
      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete your account?"
        subtitle="This cannot be undone"
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setDeleteOpen(false)}>
              Keep my account
            </Button>
            <Button
              variant="danger"
              size="md"
              onClick={() => {
                setDeleteOpen(false);
                toast({
                  title: "Nothing was deleted",
                  body: "This is a frontend demo — no account exists to remove.",
                  tone: "info",
                });
              }}
            >
              Delete permanently
            </Button>
          </>
        }
      >
        <div className="min-w-0 space-y-4">
          <p className="text-sm leading-relaxed text-ink-600">
            Deleting your account removes your profile, preferences and messages.
            Clinical records are retained for the statutory period required by law,
            then permanently destroyed.
          </p>
          <TextInput
            label="Type DELETE to confirm"
            placeholder="DELETE"
            icon={<Trash2 size={18} />}
          />
        </div>
      </Modal>
    </>
  );
}
