"use client";

import { useMemo, useState } from "react";
import {
  Wallet,
  TrendingUp,
  Clock,
  Download,
  CreditCard,
  ArrowUpRight,
  Receipt,
  Banknote,
  PiggyBank,
  Search,
  FileText,
  CalendarRange,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge, StatusBadge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import {
  PageHeading,
  Tabs,
  SearchInput,
  Pagination,
  EmptyState,
  Progress,
} from "@owalter/ui/components/Bits";
import { Table, Tr, Td } from "@owalter/ui/components/Table";
import { StatCard } from "@/components/portal/StatCard";
import { AreaChart, BarChart, DonutChart } from "@owalter/ui/charts";
import { CATEGORICAL } from "@owalter/ui/charts/palette";
import { useToast } from "@owalter/ui/components/Toast";
import { REVENUE_SERIES, TRANSACTIONS } from "@/lib/data/clinical";
import { currency } from "@owalter/ui/lib/utils";

const PER_PAGE = 7;

const SERVICE_MIX = [
  { name: "In-person sessions", value: 8420 },
  { name: "Video consultations", value: 3180 },
  { name: "Assessments", value: 2470 },
  { name: "Home visits", value: 1420 },
  { name: "Program fees", value: 680 },
];

const PAYOUTS = [
  { id: "PO-2026-03", period: "16 – 31 Jan 2026", amount: 6420, status: "paid", date: "1 Feb 2026" },
  { id: "PO-2026-02", period: "1 – 15 Jan 2026", amount: 5980, status: "paid", date: "16 Jan 2026" },
  { id: "PO-2026-04", period: "1 – 15 Feb 2026", amount: 2840, status: "processing", date: "13 Feb 2026" },
];

export default function EarningsPage() {
  const { toast } = useToast();
  const [range, setRange] = useState("7m");
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const monthTotal =
    REVENUE_SERIES.consultations[REVENUE_SERIES.consultations.length - 1] +
    REVENUE_SERIES.programs[REVENUE_SERIES.programs.length - 1];
  const prevTotal =
    REVENUE_SERIES.consultations[REVENUE_SERIES.consultations.length - 2] +
    REVENUE_SERIES.programs[REVENUE_SERIES.programs.length - 2];
  const growth = (((monthTotal - prevTotal) / prevTotal) * 100).toFixed(1);

  const outstanding = TRANSACTIONS.filter((t) => t.status !== "paid").reduce(
    (a, t) => a + t.amount,
    0,
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TRANSACTIONS.filter((t) => {
      if (tab !== "all" && t.status !== tab) return false;
      if (q && !(t.patient.toLowerCase().includes(q) || t.id.toLowerCase().includes(q)))
        return false;
      return true;
    });
  }, [tab, query]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  const sliced = range === "3m" ? -3 : range === "6m" ? -6 : -7;

  return (
    <>
      <PageHeading
        title="Revenue Dashboard"
        subtitle="Earnings, payouts and outstanding claims"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Earnings" }]}
        action={
          <>
            <Button
              variant="outline"
              size="md"
              onClick={() => toast({ title: "Statement downloaded", body: "A PDF would be generated here.", tone: "info" })}
            >
              <Download size={16} />
              Statement
            </Button>
            <Button href="/therapist/settings" variant="magenta" size="md">
              <CreditCard size={16} />
              Payout settings
            </Button>
          </>
        }
      />

      {/* Stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="This month"
          value={currency(monthTotal, { compact: true })}
          delta={`+${growth}% vs. January`}
          trend="up"
          icon={Wallet}
          tone="magenta"
          spark={REVENUE_SERIES.consultations}
        />
        <StatCard
          label="Next payout"
          value="$2,840"
          delta="Releases 13 February"
          trend="flat"
          icon={Banknote}
          tone="mint"
        />
        <StatCard
          label="Outstanding"
          value={currency(outstanding)}
          delta="2 claims in progress"
          trend="down"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Year to date"
          value={currency(38240, { compact: true })}
          delta="+18% vs. 2025"
          trend="up"
          icon={PiggyBank}
          tone="blue"
          spark={[24, 27, 29, 31, 33, 36, 38]}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          {/* Revenue trend */}
          <Card>
            <CardHeader
              title="Revenue over time"
              subtitle="Consultation fees and program fees, monthly"
              icon={<TrendingUp size={17} />}
              action={
                <Tabs
                  tabs={[
                    { key: "3m", label: "3M" },
                    { key: "6m", label: "6M" },
                    { key: "7m", label: "All" },
                  ]}
                  value={range}
                  onChange={setRange}
                />
              }
            />
            <CardBody>
              <AreaChart
                labels={REVENUE_SERIES.labels.slice(sliced)}
                series={[
                  {
                    name: "Consultations",
                    values: REVENUE_SERIES.consultations.slice(sliced),
                    color: CATEGORICAL[0],
                  },
                  {
                    name: "Programs",
                    values: REVENUE_SERIES.programs.slice(sliced),
                    color: CATEGORICAL[1],
                  },
                ]}
                height={280}
                valueFormat={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
              />
            </CardBody>
          </Card>

          {/* Transactions */}
          <Card>
            <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-magenta-50 text-magenta-600">
                  <Receipt size={17} />
                </span>
                <h3 className="text-[0.9375rem] font-bold">Transactions</h3>
              </div>
              <SearchInput
                placeholder="Search by patient or reference…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                wrapClassName="ml-auto w-full sm:w-60"
              />
            </div>

            <div className="border-b border-ink-100 px-4 py-3">
              <Tabs
                tabs={[
                  { key: "all", label: "All", count: TRANSACTIONS.length },
                  { key: "paid", label: "Paid", count: TRANSACTIONS.filter((t) => t.status === "paid").length },
                  { key: "processing", label: "Processing", count: TRANSACTIONS.filter((t) => t.status === "processing").length },
                  { key: "pending", label: "Pending", count: TRANSACTIONS.filter((t) => t.status === "pending").length },
                ]}
                value={tab}
                onChange={(k) => {
                  setTab(k);
                  setPage(1);
                }}
              />
            </div>

            {shown.length === 0 ? (
              <EmptyState
                icon={<Search size={26} />}
                title="No transactions found"
                body="Try a different filter or search term."
              />
            ) : (
              <>
                <Table head={["Reference", "Patient", "Service", "Date", "Method", "Amount", "Status"]}>
                  {shown.map((t) => (
                    <Tr key={t.id}>
                      <Td className="font-mono text-xs font-semibold text-ink-500">{t.id}</Td>
                      <Td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={t.patient} size="xs" />
                          <span className="font-semibold whitespace-nowrap text-ink-900">
                            {t.patient}
                          </span>
                        </div>
                      </Td>
                      <Td className="max-w-[13rem] truncate">{t.service}</Td>
                      <Td className="whitespace-nowrap">{t.date}</Td>
                      <Td>
                        <Badge tone={t.method === "Insurance" ? "blue" : "neutral"}>
                          {t.method}
                        </Badge>
                      </Td>
                      <Td className="font-display font-extrabold text-ink-900">
                        ${t.amount}
                      </Td>
                      <Td>
                        <StatusBadge status={t.status} />
                      </Td>
                    </Tr>
                  ))}
                </Table>
                <Pagination
                  page={current}
                  pages={pages}
                  onChange={setPage}
                  total={filtered.length}
                  perPage={PER_PAGE}
                />
              </>
            )}
          </Card>
        </div>

        {/* Rail */}
        <div className="min-w-0 space-y-6">
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-magenta-500 to-magenta-600 p-6 text-white">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[0.6875rem] font-bold tracking-wider text-magenta-100 uppercase">
                    Available balance
                  </p>
                  <p className="mt-1.5 font-display text-4xl font-extrabold text-white">
                    $2,840
                  </p>
                </div>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
                  <Wallet size={22} />
                </span>
              </div>
              <div className="mt-6 space-y-2 border-t border-white/20 pt-4 text-[0.8125rem]">
                <p className="flex justify-between text-magenta-100">
                  <span>Settled sessions</span>
                  <span className="font-bold text-white">32</span>
                </p>
                <p className="flex justify-between text-magenta-100">
                  <span>Platform fee</span>
                  <span className="font-bold text-white">−$49.00</span>
                </p>
                <p className="flex justify-between text-magenta-100">
                  <span>Next release</span>
                  <span className="font-bold text-white">Fri 13 Feb</span>
                </p>
              </div>
              <Button
                variant="outline"
                size="md"
                fullWidth
                className="mt-5 border-white/30 bg-white/10 text-white hover:border-white/60 hover:bg-white/20 hover:text-white"
                onClick={() =>
                  toast({
                    title: "Payout requested",
                    body: "Funds would arrive within 2 business days.",
                    tone: "success",
                  })
                }
              >
                <ArrowUpRight size={16} />
                Request early payout
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Revenue by service"
              subtitle="Last 30 days"
              icon={<Receipt size={17} />}
            />
            <CardBody>
              <DonutChart
                data={SERVICE_MIX}
                size={150}
                thickness={19}
                centerValue="$16k"
                centerLabel="total"
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Sessions per month"
              subtitle="Billable sessions delivered"
              icon={<CalendarRange size={17} />}
            />
            <CardBody>
              <BarChart
                labels={REVENUE_SERIES.labels}
                series={[
                  {
                    name: "Sessions",
                    values: [86, 95, 92, 108, 101, 124, 131],
                    color: CATEGORICAL[0],
                  },
                ]}
                height={190}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Payout history" icon={<Banknote size={17} />} />
            <CardBody className="space-y-3">
              {PAYOUTS.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-3 rounded-xl border border-ink-100 p-3.5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mint-50 text-mint-600">
                    <FileText size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.8125rem] font-bold">{p.period}</p>
                    <p className="truncate text-[0.6875rem] text-ink-400">
                      {p.id} · {p.date}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-sm font-extrabold">
                      ${p.amount.toLocaleString()}
                    </p>
                    <StatusBadge status={p.status} />
                  </div>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Monthly target" icon={<TrendingUp size={17} />} />
            <CardBody>
              <div className="flex items-end justify-between">
                <span className="font-display text-2xl font-extrabold">
                  {currency(monthTotal, { compact: true })}
                </span>
                <span className="text-xs text-ink-500">of $18k goal</span>
              </div>
              <Progress value={(monthTotal / 18000) * 100} tone="magenta" className="mt-2.5" />
              <p className="mt-2 text-xs text-ink-500">
                {Math.round((monthTotal / 18000) * 100)}% of target with 21 days remaining.
                At the current rate you&apos;ll land around $19.4k.
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
