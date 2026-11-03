"use client";

import { useState } from "react";
import {
  BarChart3,
  Download,
  FileText,
  TrendingUp,
  Users,
  CalendarCheck,
  Star,
  Clock,
  Activity,
  Target,
  ArrowRight,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { PageHeading, Tabs, Progress } from "@owalter/ui/components/Bits";
import { Table, Tr, Td } from "@owalter/ui/components/Table";
import { StatCard } from "@/components/portal/StatCard";
import { AreaChart, BarChart, DonutChart } from "@owalter/ui/charts";
import { CATEGORICAL } from "@owalter/ui/charts/palette";
import { SelectInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import {
  REVENUE_SERIES,
  SESSION_SERIES,
  PATIENT_MIX,
  RECOVERY_SERIES,
} from "@/lib/data/clinical";
import { PATIENTS } from "@/lib/data/people";

const OUTCOMES = [
  { measure: "Limb symmetry index", baseline: "48%", current: "78%", target: "90%", progress: 71, patients: 34 },
  { measure: "Oswestry disability index", baseline: "42", current: "18", target: "12", progress: 80, patients: 21 },
  { measure: "DASH (upper limb)", baseline: "56", current: "24", target: "15", progress: 78, patients: 18 },
  { measure: "Pain (VAS, 0–10)", baseline: "7.1", current: "2.8", target: "2.0", progress: 84, patients: 62 },
  { measure: "Return-to-sport readiness", baseline: "22%", current: "64%", target: "85%", progress: 75, patients: 16 },
];

const REPORTS = [
  { name: "January practice report", period: "1 – 31 Jan 2026", type: "Monthly", size: "1.2 MB", ready: true },
  { name: "Q4 2025 outcomes summary", period: "Oct – Dec 2025", type: "Quarterly", size: "3.4 MB", ready: true },
  { name: "Insurance claims reconciliation", period: "1 – 31 Jan 2026", type: "Billing", size: "820 KB", ready: true },
  { name: "Patient satisfaction survey", period: "Q4 2025", type: "Feedback", size: "640 KB", ready: true },
  { name: "February practice report", period: "1 – 28 Feb 2026", type: "Monthly", size: "—", ready: false },
];

const RETENTION = {
  labels: ["Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb"],
  retained: [78, 81, 79, 84, 82, 88, 91],
  completed: [61, 64, 66, 70, 68, 74, 79],
};

export default function ReportsPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [period, setPeriod] = useState("month");

  return (
    <>
      <PageHeading
        title="Reports"
        subtitle="Practice performance, clinical outcomes and downloadable summaries"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Reports" }]}
        action={
          <>
            <div className="w-44">
              <SelectInput
                aria-label="Report period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              >
                <option value="week">This week</option>
                <option value="month">This month</option>
                <option value="quarter">This quarter</option>
                <option value="year">This year</option>
              </SelectInput>
            </div>
            <Button
              variant="magenta"
              size="md"
              onClick={() =>
                toast({
                  title: "Report generated",
                  body: "A PDF would download in the real product.",
                  tone: "success",
                })
              }
            >
              <Download size={16} />
              Export report
            </Button>
          </>
        }
      />

      <Tabs
        variant="underline"
        className="mb-6"
        tabs={[
          { key: "overview", label: "Practice overview" },
          { key: "outcomes", label: "Clinical outcomes" },
          { key: "retention", label: "Retention" },
          { key: "documents", label: "Documents" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {/* ------------------------------ Overview ------------------------------ */}
      {tab === "overview" && (
        <div className="min-w-0 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Sessions delivered" value="131" delta="+5.6% vs. January" trend="up" icon={CalendarCheck} tone="magenta" spark={[86, 95, 92, 108, 101, 124, 131]} />
            <StatCard label="Utilisation" value="82%" delta="Target is 78%" trend="up" icon={Clock} tone="blue" spark={[71, 74, 73, 78, 76, 80, 82]} />
            <StatCard label="Active patients" value="148" delta="+4 this month" trend="up" icon={Users} tone="violet" />
            <StatCard label="Patient rating" value="4.9" delta="218 reviews" trend="flat" icon={Star} tone="amber" />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            <Card>
              <CardHeader
                title="Revenue and sessions"
                subtitle="Monthly totals across seven months"
                icon={<TrendingUp size={17} />}
              />
              <CardBody>
                <AreaChart
                  labels={REVENUE_SERIES.labels}
                  series={[
                    { name: "Consultations", values: REVENUE_SERIES.consultations, color: CATEGORICAL[0] },
                    { name: "Programs", values: REVENUE_SERIES.programs, color: CATEGORICAL[1] },
                  ]}
                  height={280}
                  valueFormat={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Caseload by condition"
                subtitle="148 active patients"
                icon={<Users size={17} />}
              />
              <CardBody>
                <DonutChart
                  data={PATIENT_MIX}
                  size={156}
                  thickness={20}
                  centerValue="148"
                  centerLabel="patients"
                />
              </CardBody>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Sessions this week"
                subtitle="Completed against cancelled"
                icon={<CalendarCheck size={17} />}
              />
              <CardBody>
                <BarChart
                  labels={SESSION_SERIES.labels}
                  series={[
                    { name: "Completed", values: SESSION_SERIES.completed, color: CATEGORICAL[0] },
                    { name: "Cancelled", values: SESSION_SERIES.cancelled, color: CATEGORICAL[1] },
                  ]}
                  height={230}
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Adherence by patient"
                subtitle="Exercise completion this week"
                icon={<Activity size={17} />}
              />
              <CardBody className="space-y-3.5">
                {PATIENTS.slice(0, 6).map((p) => (
                  <div key={p.id}>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink-700">{p.name}</span>
                      <span className="font-bold text-ink-900">{p.adherence}%</span>
                    </div>
                    <Progress
                      value={p.adherence}
                      tone={p.adherence >= 85 ? "mint" : p.adherence >= 75 ? "flame" : "magenta"}
                      size="sm"
                    />
                  </div>
                ))}
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {/* ------------------------------ Outcomes ------------------------------ */}
      {tab === "outcomes" && (
        <div className="min-w-0 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Goals met" value="79%" delta="+5 pts vs. Q4" trend="up" icon={Target} tone="mint" />
            <StatCard label="Median episode length" value="11 wks" delta="−1 week vs. Q4" trend="down" icon={Clock} tone="blue" />
            <StatCard label="Discharged on plan" value="86%" delta="Of completed episodes" trend="up" icon={CalendarCheck} tone="magenta" />
          </div>

          <Card>
            <CardHeader
              title="Validated outcome measures"
              subtitle="Cohort averages from baseline to current"
              icon={<Target size={17} />}
            />
            <Table head={["Measure", "Baseline", "Current", "Target", "Progress to target", "Patients"]}>
              {OUTCOMES.map((o) => (
                <Tr key={o.measure}>
                  <Td className="font-semibold text-ink-900">{o.measure}</Td>
                  <Td className="text-ink-400">{o.baseline}</Td>
                  <Td className="font-display font-extrabold text-ink-900">{o.current}</Td>
                  <Td>{o.target}</Td>
                  <Td>
                    <div className="w-32">
                      <span className="text-xs font-bold text-ink-800">{o.progress}%</span>
                      <Progress
                        value={o.progress}
                        tone={o.progress >= 80 ? "mint" : "magenta"}
                        size="sm"
                        className="mt-1"
                      />
                    </div>
                  </Td>
                  <Td>
                    <Badge tone="neutral">{o.patients}</Badge>
                  </Td>
                </Tr>
              ))}
            </Table>
          </Card>

          <Card>
            <CardHeader
              title="Strength and mobility recovery"
              subtitle="Cohort mean across a nine-week episode"
              icon={<Activity size={17} />}
            />
            <CardBody>
              <AreaChart
                labels={RECOVERY_SERIES.labels}
                series={[
                  { name: "Strength", values: RECOVERY_SERIES.strength, color: CATEGORICAL[0] },
                  { name: "Mobility", values: RECOVERY_SERIES.mobility, color: CATEGORICAL[1] },
                ]}
                height={280}
                valueFormat={(v) => `${v}%`}
              />
            </CardBody>
          </Card>
        </div>
      )}

      {/* ------------------------------ Retention ----------------------------- */}
      {tab === "retention" && (
        <div className="min-w-0 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Retention rate" value="91%" delta="+3 pts vs. January" trend="up" icon={Users} tone="mint" spark={RETENTION.retained} />
            <StatCard label="Program completion" value="79%" delta="+5 pts vs. January" trend="up" icon={CalendarCheck} tone="magenta" spark={RETENTION.completed} />
            <StatCard label="No-show rate" value="3.1%" delta="−0.8 pts vs. January" trend="down" icon={Clock} tone="blue" />
          </div>

          <Card>
            <CardHeader
              title="Retention and completion"
              subtitle="Percentage of patients retained past week four, and completing their full program"
              icon={<TrendingUp size={17} />}
            />
            <CardBody>
              <AreaChart
                labels={RETENTION.labels}
                series={[
                  { name: "Retained past week 4", values: RETENTION.retained, color: CATEGORICAL[0] },
                  { name: "Completed program", values: RETENTION.completed, color: CATEGORICAL[1] },
                ]}
                height={280}
                valueFormat={(v) => `${v}%`}
              />
            </CardBody>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Why patients disengage" subtitle="Self-reported at exit, last quarter" icon={<Users size={17} />} />
              <CardBody>
                <DonutChart
                  data={[
                    { name: "Goals achieved", value: 42 },
                    { name: "Cost / benefits used up", value: 18 },
                    { name: "Time constraints", value: 14 },
                    { name: "Relocated", value: 9 },
                    { name: "Referred elsewhere", value: 7 },
                  ]}
                  size={150}
                  thickness={19}
                  centerValue="90"
                  centerLabel="exits"
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="New vs. returning" subtitle="Patients starting an episode each month" icon={<Users size={17} />} />
              <CardBody>
                <BarChart
                  labels={RETENTION.labels}
                  series={[
                    { name: "New", values: [9, 11, 8, 14, 10, 16, 13], color: CATEGORICAL[0] },
                    { name: "Returning", values: [4, 5, 6, 5, 7, 6, 8], color: CATEGORICAL[1] },
                  ]}
                  height={230}
                />
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {/* ------------------------------ Documents ----------------------------- */}
      {tab === "documents" && (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Card>
            <CardHeader
              title="Generated reports"
              subtitle="Ready to download or share with a referrer"
              icon={<FileText size={17} />}
            />
            <CardBody className="space-y-3">
              {REPORTS.map((r) => (
                <div
                  key={r.name}
                  className="flex flex-wrap items-center gap-4 rounded-2xl border border-ink-100 p-4 transition-colors hover:border-magenta-200"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-magenta-50 text-magenta-600">
                    <FileText size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.9375rem] font-bold">{r.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
                      <span>{r.period}</span>
                      <Badge tone="neutral">{r.type}</Badge>
                      <span>{r.size}</span>
                    </div>
                  </div>
                  {r.ready ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toast({ title: "Download started", body: r.name, tone: "success" })}
                    >
                      <Download size={14} />
                      Download
                    </Button>
                  ) : (
                    <Badge tone="amber" dot>
                      Generating
                    </Badge>
                  )}
                </div>
              ))}
            </CardBody>
          </Card>

          <div className="min-w-0 space-y-6">
            <Card>
              <CardHeader title="Build a custom report" icon={<BarChart3 size={17} />} />
              <CardBody className="min-w-0 space-y-4">
                <SelectInput label="Report type">
                  <option>Practice performance</option>
                  <option>Clinical outcomes</option>
                  <option>Billing reconciliation</option>
                  <option>Patient satisfaction</option>
                  <option>Individual patient summary</option>
                </SelectInput>
                <SelectInput label="Period">
                  <option>Last 7 days</option>
                  <option>Last 30 days</option>
                  <option>Last quarter</option>
                  <option>Year to date</option>
                  <option>Custom range</option>
                </SelectInput>
                <SelectInput label="Format">
                  <option>PDF (formatted)</option>
                  <option>CSV (raw data)</option>
                  <option>XLSX (spreadsheet)</option>
                </SelectInput>
                <Button
                  variant="magenta"
                  size="md"
                  fullWidth
                  onClick={() =>
                    toast({
                      title: "Report queued",
                      body: "You'd be notified when it's ready.",
                      tone: "success",
                    })
                  }
                >
                  Generate report
                  <ArrowRight size={15} />
                </Button>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Scheduled reports" icon={<Clock size={17} />} />
              <CardBody className="space-y-3">
                {[
                  { name: "Monthly practice report", when: "1st of each month" },
                  { name: "Weekly adherence digest", when: "Every Monday, 06:00" },
                  { name: "Quarterly outcomes", when: "1 Jan / Apr / Jul / Oct" },
                ].map((s) => (
                  <div
                    key={s.name}
                    className="flex items-center justify-between gap-3 rounded-xl border border-ink-100 p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[0.8125rem] font-bold">{s.name}</p>
                      <p className="truncate text-[0.6875rem] text-ink-400">{s.when}</p>
                    </div>
                    <Badge tone="mint" dot>
                      On
                    </Badge>
                  </div>
                ))}
              </CardBody>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
