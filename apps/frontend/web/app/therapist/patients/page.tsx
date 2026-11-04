"use client";

import { useMemo, useState } from "react";
import {
  Users,
  Search,
  Plus,
  MessageSquare,
  CalendarPlus,
  FileText,
  MoreVertical,
  TrendingUp,
  Phone,
  Mail,
  Clock,
  Activity,
  LayoutGrid,
  List,
  UserCheck,
  PauseCircle,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import { Card } from "@owalter/ui/components/Card";
import { Badge, StatusBadge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Modal } from "@owalter/ui/components/Modal";
import {
  PageHeading,
  Tabs,
  SearchInput,
  Progress,
  EmptyState,
  Pagination,
  Dropdown,
  MenuItem,
  MenuDivider,
} from "@owalter/ui/components/Bits";
import { Table, Tr, Td } from "@owalter/ui/components/Table";
import { StatCard } from "@/components/portal/StatCard";
import { AreaChart } from "@owalter/ui/charts";
import { CATEGORICAL } from "@owalter/ui/charts/palette";
import { TextInput, SelectInput, TextArea } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { PATIENTS, type Patient } from "@/lib/data/people";
import { RECOVERY_SERIES, PAIN_SERIES } from "@/lib/data/clinical";
import { cn } from "@owalter/ui/lib/utils";
import { LiveTherapistPatients } from "@/components/portal/LiveTherapistPatients";
import { api } from "@/lib/api";

const PER_PAGE = 6;

export default function PatientsPage() {
  return api ? <LiveTherapistPatients /> : <DemoPatients />;
}

/** The client-approved prototype, on sample data. */
function DemoPatients() {
  const { toast } = useToast();
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<"grid" | "table">("grid");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<Patient | null>(null);
  const [adding, setAdding] = useState(false);

  const counts = {
    all: PATIENTS.length,
    active: PATIENTS.filter((p) => p.status === "active").length,
    paused: PATIENTS.filter((p) => p.status === "paused").length,
    completed: PATIENTS.filter((p) => p.status === "completed").length,
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PATIENTS.filter((p) => {
      if (tab !== "all" && p.status !== tab) return false;
      if (
        q &&
        !(
          p.name.toLowerCase().includes(q) ||
          p.condition.toLowerCase().includes(q) ||
          p.program.toLowerCase().includes(q)
        )
      )
        return false;
      return true;
    });
  }, [tab, query]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  return (
    <>
      <PageHeading
        title="Patients"
        subtitle="Your full caseload with adherence and progress at a glance"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Patients" }]}
        action={
          <>
            <Button
              variant="glass"
              size="md"
              onClick={() => toast({ title: "Caseload exported", body: "A CSV would download here.", tone: "info" })}
            >
              <FileText size={16} />
              Export
            </Button>
            <Button variant="magenta" size="md" onClick={() => setAdding(true)}>
              <Plus size={16} />
              Add patient
            </Button>
          </>
        }
      />

      {/* Stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total patients" value={String(counts.all)} delta="2 added this week" trend="up" icon={Users} tone="magenta" />
        <StatCard label="Active care" value={String(counts.active)} delta="On a live program" trend="flat" icon={UserCheck} tone="mint" />
        <StatCard label="Avg. adherence" value="85%" delta="+3 vs. last month" trend="up" icon={Activity} tone="blue" />
        <StatCard label="Discharged" value={String(counts.completed)} delta="Goals met" trend="up" icon={CheckCircle2} tone="violet" />
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
          <Tabs
            tabs={[
              { key: "all", label: "All", count: counts.all },
              { key: "active", label: "Active", count: counts.active },
              { key: "paused", label: "Paused", count: counts.paused },
              { key: "completed", label: "Discharged", count: counts.completed },
            ]}
            value={tab}
            onChange={(k) => {
              setTab(k);
              setPage(1);
            }}
          />
          <div className="ml-auto flex items-center gap-2.5">
            <SearchInput
              placeholder="Search by name or condition…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              wrapClassName="w-full sm:w-64"
            />
            <div className="flex rounded-xl border border-ink-200 bg-white p-1">
              {(
                [
                  { k: "grid", icon: LayoutGrid },
                  { k: "table", icon: List },
                ] as const
              ).map((v) => (
                <button
                  key={v.k}
                  onClick={() => setLayout(v.k)}
                  aria-label={`${v.k} view`}
                  aria-pressed={layout === v.k}
                  className={cn(
                    "flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-lg transition-colors",
                    layout === v.k ? "bg-ink-900 text-white" : "text-ink-400 hover:text-ink-700",
                  )}
                >
                  <v.icon size={15} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {shown.length === 0 ? (
          <EmptyState
            icon={<Search size={26} />}
            title="No patients match"
            body="Try a different tab or clear the search."
            action={
              <Button
                variant="magenta"
                size="md"
                onClick={() => {
                  setTab("all");
                  setQuery("");
                }}
              >
                Show all patients
              </Button>
            }
          />
        ) : layout === "grid" ? (
          <>
            <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((p) => (
                <div
                  key={p.id}
                  className="group flex flex-col rounded-2xl border border-ink-100 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-magenta-200 hover:shadow-[var(--shadow-lift)]"
                >
                  <div className="flex items-start gap-3.5">
                    <Avatar name={p.name} size="lg" status={p.status === "active" ? "online" : "offline"} />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-[0.9375rem] font-bold">{p.name}</h2>
                      <p className="mt-0.5 truncate text-xs text-ink-500">
                        {p.age} · {p.gender}
                      </p>
                      <div className="mt-1.5">
                        <StatusBadge status={p.status === "completed" ? "completed" : p.status} />
                      </div>
                    </div>
                    <Dropdown
                      trigger={
                        <button
                          aria-label="Patient actions"
                          aria-haspopup="menu"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-400 pointer-coarse:h-11 pointer-coarse:w-11 transition-colors hover:bg-ink-100 hover:text-ink-800"
                        >
                          <MoreVertical size={16} />
                        </button>
                      }
                    >
                      {(close) => (
                        <>
                          <MenuItem icon={<FileText size={15} />} onClick={() => { setDetail(p); close(); }}>
                            Open record
                          </MenuItem>
                          <MenuItem icon={<MessageSquare size={15} />} href="/therapist/messages" onClick={close}>
                            Send message
                          </MenuItem>
                          <MenuItem icon={<CalendarPlus size={15} />} href="/therapist/appointments" onClick={close}>
                            Book session
                          </MenuItem>
                          <MenuDivider />
                          <MenuItem icon={<PauseCircle size={15} />} onClick={() => { close(); toast({ title: "Program paused", body: p.name, tone: "info" }); }}>
                            Pause program
                          </MenuItem>
                        </>
                      )}
                    </Dropdown>
                  </div>

                  <p className="mt-4 text-[0.8125rem] font-semibold text-ink-700">{p.condition}</p>
                  <p className="mt-1 text-xs text-ink-500">{p.program}</p>

                  <div className="mt-4 space-y-3">
                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-ink-500">Recovery</span>
                        <span className="font-bold text-ink-800">{p.progress}%</span>
                      </div>
                      <Progress value={p.progress} tone="magenta" size="sm" />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-ink-500">Adherence</span>
                        <span
                          className={cn(
                            "font-bold",
                            p.adherence >= 85 ? "text-mint-600" : p.adherence >= 75 ? "text-amber-600" : "text-rose-600",
                          )}
                        >
                          {p.adherence}%
                        </span>
                      </div>
                      <Progress
                        value={p.adherence}
                        tone={p.adherence >= 85 ? "mint" : "flame"}
                        size="sm"
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-1.5 text-xs text-ink-500">
                    <Clock size={12} />
                    Next: <span className="font-semibold text-ink-700">{p.nextSession}</span>
                  </div>

                  <div className="mt-auto flex gap-2 border-t border-ink-100 pt-4">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => setDetail(p)}>
                      Record
                    </Button>
                    <Button href="/therapist/messages" variant="magenta" size="sm" className="flex-1">
                      <MessageSquare size={13} />
                      Message
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <Pagination page={current} pages={pages} onChange={setPage} total={filtered.length} perPage={PER_PAGE} />
          </>
        ) : (
          <>
            <Table head={["Patient", "Condition", "Program", "Progress", "Adherence", "Next session", ""]}>
              {shown.map((p) => (
                <Tr key={p.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar name={p.name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink-900">{p.name}</p>
                        <p className="truncate text-xs text-ink-400">
                          {p.age} · {p.gender}
                        </p>
                      </div>
                    </div>
                  </Td>
                  <Td className="max-w-[12rem] truncate">{p.condition}</Td>
                  <Td className="max-w-[11rem] truncate">{p.program}</Td>
                  <Td>
                    <div className="w-24">
                      <span className="text-xs font-bold text-ink-800">{p.progress}%</span>
                      <Progress value={p.progress} tone="magenta" size="sm" className="mt-1" />
                    </div>
                  </Td>
                  <Td>
                    <Badge tone={p.adherence >= 85 ? "mint" : p.adherence >= 75 ? "amber" : "rose"}>
                      {p.adherence}%
                    </Badge>
                  </Td>
                  <Td className="whitespace-nowrap">{p.nextSession}</Td>
                  <Td className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => setDetail(p)}>
                      Open
                      <ChevronRight size={14} />
                    </Button>
                  </Td>
                </Tr>
              ))}
            </Table>
            <Pagination page={current} pages={pages} onChange={setPage} total={filtered.length} perPage={PER_PAGE} />
          </>
        )}
      </Card>

      {/* -------------------------- Patient record modal ------------------------- */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        size="xl"
        title={detail?.name}
        subtitle={detail ? `${detail.age} · ${detail.gender} · patient since ${detail.since}` : ""}
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setDetail(null)}>
              Close
            </Button>
            <Button href="/therapist/messages" variant="outline" size="md">
              <MessageSquare size={15} />
              Message
            </Button>
            <Button href="/therapist/appointments" variant="magenta" size="md">
              <CalendarPlus size={15} />
              Book session
            </Button>
          </>
        }
      >
        {detail && (
          <div className="min-w-0 space-y-6">
            <div className="flex flex-wrap items-center gap-5 rounded-2xl bg-ink-50 p-5">
              <Avatar name={detail.name} size="xl" />
              <div className="min-w-0 flex-1">
                <StatusBadge status={detail.status === "completed" ? "completed" : detail.status} />
                <p className="mt-2 text-[0.9375rem] font-bold">{detail.condition}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-500">
                  <span className="flex items-center gap-1.5">
                    <Phone size={12} />
                    {detail.phone}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Mail size={12} />
                    {detail.email}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { v: `${detail.progress}%`, l: "Recovery" },
                { v: `${detail.adherence}%`, l: "Adherence" },
                { v: `${detail.sessionsDone}/${detail.sessionsPlanned}`, l: "Sessions" },
                { v: detail.lastSeen, l: "Last seen" },
              ].map((s) => (
                <div key={s.l} className="rounded-2xl border border-ink-100 p-4 text-center">
                  <p className="font-display text-xl font-bold">{s.v}</p>
                  <p className="mt-0.5 text-[0.6875rem] font-semibold text-ink-400">{s.l}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-ink-100 p-5">
                <h4 className="flex items-center gap-2 text-[0.8125rem] font-bold">
                  <TrendingUp size={15} className="text-magenta-500" />
                  Strength &amp; mobility
                </h4>
                <div className="mt-3">
                  <AreaChart
                    labels={RECOVERY_SERIES.labels}
                    series={[
                      { name: "Strength", values: RECOVERY_SERIES.strength, color: CATEGORICAL[0] },
                      { name: "Mobility", values: RECOVERY_SERIES.mobility, color: CATEGORICAL[1] },
                    ]}
                    height={180}
                    valueFormat={(v) => `${v}%`}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-ink-100 p-5">
                <h4 className="flex items-center gap-2 text-[0.8125rem] font-bold">
                  <Activity size={15} className="text-blue-500" />
                  Reported pain (VAS)
                </h4>
                <div className="mt-3">
                  <AreaChart
                    labels={PAIN_SERIES.labels}
                    series={[{ name: "Pain score", values: PAIN_SERIES.pain, color: CATEGORICAL[2] }]}
                    height={180}
                    valueFormat={(v) => `${v}`}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-ink-100 p-5">
              <h4 className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                Clinical note
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{detail.notes}</p>
            </div>

            <TextArea
              label="Add a session note"
              rows={3}
              placeholder="SOAP note — subjective, objective, assessment, plan."
            />
          </div>
        )}
      </Modal>

      {/* ----------------------------- Add patient ----------------------------- */}
      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add a patient"
        subtitle="They'll get an invite to claim the account"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button
              variant="magenta"
              size="md"
              onClick={() => {
                setAdding(false);
                toast({
                  title: "Invitation sent",
                  body: "Nothing was actually sent — this is a demo.",
                  tone: "success",
                });
              }}
            >
              Send invitation
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Full name" placeholder="Priya Naidoo" />
          <TextInput label="Email" type="email" placeholder="priya@example.com" />
          <TextInput label="Phone" type="tel" placeholder="(954) 555-0100" />
          <TextInput label="Age" type="number" placeholder="34" className="no-spin" />
          <div className="sm:col-span-2">
            <TextInput label="Presenting condition" placeholder="Rotator cuff tendinopathy" />
          </div>
          <SelectInput label="Assign program">
            <option>Knee Rebuild — Phase 2</option>
            <option>Spine Care Foundations</option>
            <option>Shoulder Strength Ladder</option>
            <option>Return to Sprint</option>
            <option>No program yet</option>
          </SelectInput>
          <SelectInput label="Initial session type">
            <option>Assessment (60 min)</option>
            <option>In-person session (45 min)</option>
            <option>Video consultation (30 min)</option>
          </SelectInput>
        </div>
      </Modal>
    </>
  );
}
