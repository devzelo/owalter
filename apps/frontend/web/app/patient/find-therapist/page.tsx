"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Search,
  SlidersHorizontal,
  Briefcase,
  MapPin,
  Video,
  Home,
  Languages,
  ShieldCheck,
  CalendarClock,
  Heart,
  Star,
  Users,
  X,
  Stethoscope,
  ArrowUpDown,
} from "lucide-react";
import { Card } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Modal } from "@owalter/ui/components/Modal";
import {
  PageHeading,
  SearchInput,
  Rating,
  EmptyState,
  Tabs,
} from "@owalter/ui/components/Bits";
import { SelectInput, TextArea } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { BookingModal } from "@/components/portal/BookingModal";
import { BookVisit } from "@/components/portal/BookVisit";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { api } from "@/lib/api";
import { toPortalTherapist } from "@/lib/appointments";
import { THERAPISTS, SPECIALTIES, type Therapist } from "@/lib/data/people";
import { useApi } from "@/lib/use-api";
import { cn } from "@owalter/ui/lib/utils";
import { BRAND } from "@owalter/contracts";

const MODES = (api ? ["Any mode", "Video", "Home visit"] : ["Any mode", "In-person", "Video", "Home visit"]) as readonly string[];
// Reviews and saved lists don't exist in the live product yet, so neither appears there.
const SORTS = [
  ...(api
    ? []
    : [
        { key: "rating", label: "Highest rated" },
        { key: "reviews", label: "Most reviewed" },
      ]),
  // The practice sets one price per visit type, so there's nothing to compare live (client feedback 2026-12-03, 2.3).
  ...(api
    ? []
    : [
        { key: "price-low", label: "Price: low to high" },
        { key: "price-high", label: "Price: high to low" },
      ]),
  { key: "experience", label: "Most experienced" },
];

const CATEGORY_CHIPS = [
  { label: "Physical Therapy", icon: Stethoscope },
  { label: "Mental Health", icon: Heart },
  { label: "Sports Rehab", icon: Users },
  { label: "Speech Therapy", icon: Languages },
  { label: "Nutrition", icon: Star },
];

/** Live mode has no waitlist; the client-approved demo keeps its wording. */
const NOT_TAKING = api ? "Not taking new patients" : "Waitlist only";

export default function FindTherapistPage() {
  const { toast } = useToast();
  const router = useRouter();
  const live = useApi(api?.therapists ?? null);
  const directory: Therapist[] = useMemo(
    () => (api ? (live.data?.therapists ?? []).map(toPortalTherapist) : THERAPISTS),
    [live.data],
  );
  const specialties = useMemo(
    () =>
      api
        ? ["All specialties", ...new Set(directory.map((t) => t.specialty).filter(Boolean))]
        : SPECIALTIES,
    [directory],
  );
  const [query, setQuery] = useState("");
  const [specialty, setSpecialty] = useState("All specialties");
  const [mode, setMode] = useState<string>("Any mode");
  const [sort, setSort] = useState(api ? "experience" : "rating");
  const [maxRate, setMaxRate] = useState(150);
  const [acceptingOnly, setAcceptingOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [saved, setSaved] = useState<string[]>(api ? [] : ["t-ayanda"]);
  const [profile, setProfile] = useState<Therapist | null>(null);
  const [booking, setBooking] = useState<Therapist | null>(null);
  const [view, setView] = useState("all");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = directory.filter((t) => {
      if (view === "saved" && !saved.includes(t.id)) return false;
      if (specialty !== "All specialties" && !t.categories.includes(specialty))
        return false;
      if (mode !== "Any mode" && !t.mode.includes(mode as never)) return false;
      // The slider's top value means "no limit" ($150+).
      if (maxRate < 150 && t.rate > maxRate) return false;
      if (acceptingOnly && !t.accepting) return false;
      if (
        q &&
        !(
          t.name.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.specialty.toLowerCase().includes(q) ||
          t.focusAreas.some((f) => f.toLowerCase().includes(q))
        )
      )
        return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      switch (sort) {
        case "reviews":
          return b.reviews - a.reviews;
        case "price-low":
          return a.rate - b.rate;
        case "price-high":
          return b.rate - a.rate;
        case "experience":
          return b.experience - a.experience;
        default:
          return b.rating - a.rating;
      }
    });
    return list;
  }, [directory, query, specialty, mode, sort, maxRate, acceptingOnly, view, saved]);

  const toggleSave = (id: string, name: string) => {
    setSaved((s) => {
      const has = s.includes(id);
      toast({
        title: has ? "Removed from saved" : "Saved to your list",
        body: name,
        tone: has ? "info" : "success",
      });
      return has ? s.filter((x) => x !== id) : [...s, id];
    });
  };

  const activeFilters =
    (specialty !== "All specialties" ? 1 : 0) +
    (mode !== "Any mode" ? 1 : 0) +
    (maxRate < 150 ? 1 : 0) +
    (acceptingOnly ? 1 : 0);

  const clearFilters = () => {
    setSpecialty("All specialties");
    setMode("Any mode");
    setMaxRate(150);
    setAcceptingOnly(false);
  };

  const filterPanel = (
    <div className="min-w-0 space-y-6">
      <div>
        <p className="mb-2.5 text-[0.6875rem] font-bold tracking-[0.08em] text-ink-400 uppercase">
          Specialty
        </p>
        <div className="space-y-1">
          {specialties.map((s) => (
            <button
              key={s}
              onClick={() => setSpecialty(s)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[0.8125rem] font-medium transition-colors",
                specialty === s
                  ? "bg-accent-soft font-bold text-accent-ink"
                  : "text-ink-600 hover:bg-ink-100",
              )}
            >
              {s}
              <span className="text-[0.6875rem] text-ink-400">
                {s === "All specialties"
                  ? directory.length
                  : directory.filter((t) => t.categories.includes(s)).length}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2.5 text-[0.6875rem] font-bold tracking-[0.08em] text-ink-400 uppercase">
          Consultation mode
        </p>
        <div className="flex flex-wrap gap-2">
          {MODES.map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                "rounded-lg border px-3 py-2 text-[0.75rem] font-semibold transition-colors",
                mode === m
                  ? "border-accent bg-accent text-white"
                  : "border-ink-200 text-ink-600 hover:border-accent-line",
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {!api && (
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <p className="text-[0.6875rem] font-bold tracking-[0.08em] text-ink-400 uppercase">
              Max session fee
            </p>
            <span className="font-display text-sm font-bold text-accent-ink">
              ${maxRate}
            </span>
          </div>
          <input
            type="range"
            aria-label="Maximum session price"
            min={60}
            max={150}
            step={5}
            value={maxRate}
            onChange={(e) => setMaxRate(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-ink-200 accent-flame-500"
          />
          <div className="mt-1.5 flex justify-between text-[0.6875rem] font-semibold text-ink-400">
            <span>$60</span>
            <span>$150+</span>
          </div>
        </div>
      )}

      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-ink-100 p-3.5">
        <span className="text-[0.8125rem] font-semibold text-ink-700">
          Accepting new patients
        </span>
        <input
          type="checkbox"
          checked={acceptingOnly}
          onChange={(e) => setAcceptingOnly(e.target.checked)}
          className="h-4 w-4 accent-flame-500"
        />
      </label>

      {activeFilters > 0 && (
        <Button variant="ghost" size="sm" fullWidth onClick={clearFilters}>
          <X size={14} />
          Clear {activeFilters} filter{activeFilters > 1 ? "s" : ""}
        </Button>
      )}
    </div>
  );

  // One provider: straight to their visit types (client feedback 2026-12-03, 1.9).
  const only = api && live.data?.therapists.length === 1 ? live.data.therapists[0]! : null;
  if (only) return <BookVisit therapist={only} />;

  return (
    <>
      <PageHeading
        lead="Find a"
        title="Therapist"
        subtitle={
          api
            ? "Choose a therapist and request a time that works for you"
            : "860 verified clinicians across eight disciplines"
        }
        crumbs={[{ label: "Patient", href: "/patient" }, { label: "Find Therapist" }]}
      />

      {/* Category chips */}
      <div className="mb-5 flex gap-2.5 overflow-x-auto pb-1">
        {(api
          ? specialties.slice(1).map((label) => ({ label, icon: Stethoscope }))
          : CATEGORY_CHIPS
        ).map((c) => (
          <button
            key={c.label}
            onClick={() =>
              setSpecialty(specialty === c.label ? "All specialties" : c.label)
            }
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-[0.8125rem] font-semibold transition-all duration-200",
              specialty === c.label
                ? "border-accent bg-accent text-white shadow-[var(--shadow-glow-flame)]"
                : "border-ink-200 bg-white text-ink-600 hover:-translate-y-0.5 hover:border-accent-line hover:text-accent-ink",
            )}
          >
            <c.icon size={15} />
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        {/* Desktop filters */}
        <aside className="hidden lg:block">
          <Card className="sticky top-24 p-5">
            <div className="mb-5 flex items-center gap-2">
              <SlidersHorizontal size={16} className="text-accent" />
              <h3 className="text-sm font-bold">Filters</h3>
              {activeFilters > 0 && <Badge tone="flame">{activeFilters}</Badge>}
            </div>
            {filterPanel}
          </Card>
        </aside>

        <div className="min-w-0">
          {/* Toolbar */}
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <SearchInput
              placeholder="Search by name, condition or focus area…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              wrapClassName="flex-1 min-w-[14rem]"
            />
            <Button
              variant="outline"
              size="md"
              className="lg:hidden"
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal size={16} />
              Filters
              {activeFilters > 0 && <Badge tone="flame">{activeFilters}</Badge>}
            </Button>
            <div className="flex h-11 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3.5">
              <ArrowUpDown size={15} className="shrink-0 text-ink-400" />
              <select
                aria-label="Sort therapists"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="h-full cursor-pointer appearance-none bg-transparent pr-1 text-[0.8125rem] font-semibold text-ink-700 outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            {!api && (
              <Tabs
                tabs={[
                  { key: "all", label: "All therapists", count: directory.length },
                  { key: "saved", label: "Saved", count: saved.length },
                ]}
                value={view}
                onChange={setView}
              />
            )}
            <p className="text-[0.8125rem] text-ink-500">
              <span className="font-bold text-ink-800">{results.length}</span>{" "}
              {results.length === 1 ? "therapist" : "therapists"} found
            </p>
          </div>

          {api && live.loading ? (
            <Card>
              <LoadingState label="Loading therapists…" />
            </Card>
          ) : live.error ? (
            <Card>
              <ErrorState message={live.error} onRetry={() => void live.refresh()} />
            </Card>
          ) : results.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Search size={26} />}
                title="No therapists match those filters"
                body="Try widening your budget, changing the consultation mode, or clearing the specialty filter."
                action={
                  <Button size="md" onClick={clearFilters}>
                    Clear all filters
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {results.map((t) => (
                <Card key={t.id} hover className="flex flex-col p-5">
                  <div className="flex items-start gap-4">
                    <Avatar name={t.name} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="flex items-center gap-1.5 text-[0.9375rem] leading-snug font-bold">
                            <span className="truncate">{t.name}</span>
                            {t.verified && (
                              <ShieldCheck size={14} className="shrink-0 text-mint-500" />
                            )}
                          </h2>
                          <p className="mt-0.5 truncate text-xs text-ink-500">{t.title}</p>
                        </div>
                        {!api && (
                          <button
                            onClick={() => toggleSave(t.id, t.name)}
                            aria-label={saved.includes(t.id) ? "Remove from saved" : "Save therapist"}
                            className="shrink-0 rounded-lg p-1.5 transition-colors hover:bg-ink-100"
                          >
                            <Heart
                              size={17}
                              className={cn(
                                "transition-colors",
                                saved.includes(t.id)
                                  ? "fill-accent text-accent"
                                  : "text-ink-300",
                              )}
                            />
                          </button>
                        )}
                      </div>
                      {t.reviews > 0 && (
                        <div className="mt-2">
                          <Rating value={t.rating} count={t.reviews} size={13} />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {t.focusAreas.slice(0, 3).map((f) => (
                      <Badge key={f} tone="neutral">
                        {f}
                      </Badge>
                    ))}
                    {t.focusAreas.length > 3 && (
                      <Badge tone="neutral">+{t.focusAreas.length - 3}</Badge>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-ink-500">
                    <span className="flex items-center gap-1.5">
                      <MapPin size={12} className="shrink-0" />
                      <span className="truncate">{t.location}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Briefcase size={12} className="shrink-0" />
                      {t.experience} years
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Languages size={12} className="shrink-0" />
                      <span className="truncate">{t.languages.join(", ")}</span>
                    </span>
                    {t.patients > 0 && (
                      <span className="flex items-center gap-1.5">
                        <Users size={12} className="shrink-0" />
                        {t.patients} patients
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {t.mode.map((m) => (
                      <Badge
                        key={m}
                        tone={m === "Video" ? "violet" : m === "Home visit" ? "amber" : "blue"}
                      >
                        {m === "Video" ? <Video size={10} /> : m === "Home visit" ? <Home size={10} /> : <Stethoscope size={10} />}
                        {m}
                      </Badge>
                    ))}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4">
                    <div className="min-w-0">
                      <p className="font-display text-xl font-bold">
                        {api && <span className="text-xs font-semibold text-ink-500">from </span>}${t.rate}
                      </p>
                      <p className="flex items-center gap-1 text-[0.6875rem] text-ink-400">
                        <CalendarClock size={10} />
                        {t.nextSlot}
                      </p>
                    </div>
                    <div className="ml-auto flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setProfile(t)}>
                        Profile
                      </Button>
                      <Button
                        size="sm"
                        disabled={!t.accepting}
                        onClick={() => setBooking(t)}
                        className={cn("whitespace-nowrap", !t.accepting && "opacity-50")}
                      >
                        {t.accepting ? "Book Appointment" : NOT_TAKING}
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile filters */}
      <Modal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        subtitle={`${results.length} therapists match`}
        footer={
          <>
            <Button variant="ghost" size="md" onClick={clearFilters}>
              Clear all
            </Button>
            <Button size="md" onClick={() => setFiltersOpen(false)}>
              Show {results.length} results
            </Button>
          </>
        }
      >
        {filterPanel}
      </Modal>

      {/* Profile modal */}
      <Modal
        open={!!profile}
        onClose={() => setProfile(null)}
        size="lg"
        title={profile?.name}
        subtitle={profile?.title}
        footer={
          <>
            {!api && (
              <Button variant="ghost" size="md" href="/patient/messages">
                Message
              </Button>
            )}
            <Button
              size="md"
              // A therapist not taking new patients can't be booked: don't offer it (QA F8).
              disabled={!profile?.accepting}
              onClick={() => {
                const t = profile;
                setProfile(null);
                setBooking(t);
              }}
            >
              Book Appointment
            </Button>
          </>
        }
      >
        {profile && (
          <div className="min-w-0 space-y-6">
            <div className="flex flex-wrap items-center gap-5 rounded-2xl bg-ink-50 p-5">
              <Avatar name={profile.name} size="xl" />
              <div className="min-w-0 flex-1">
                {profile.reviews > 0 && <Rating value={profile.rating} count={profile.reviews} />}
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {profile.verified && (
                    <Badge tone="mint">
                      <ShieldCheck size={11} />
                      Verified
                    </Badge>
                  )}
                  <Badge tone={profile.accepting ? "blue" : "amber"}>
                    {profile.accepting ? "Accepting patients" : NOT_TAKING}
                  </Badge>
                </div>
              </div>
              <div className="text-right">
                <p className="font-display text-3xl font-bold">${profile.rate}</p>
                <p className="text-[0.6875rem] text-ink-400">{api ? "starting price" : "per session"}</p>
              </div>
            </div>

            <div>
              <h4 className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                About
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{profile.bio}</p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {[
                { k: "Experience", v: `${profile.experience} years in practice` },
                { k: "Patients treated", v: profile.patients ? `${profile.patients} on ${BRAND}` : "" },
                { k: "Education", v: profile.education },
                { k: "Languages", v: profile.languages.join(", ") },
                { k: "Location", v: profile.location },
                { k: "Next availability", v: profile.nextSlot },
              ]
                .filter((row) => row.v)
                .map((row) => (
                <div key={row.k}>
                  <dt className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                    {row.k}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-ink-800">{row.v}</dd>
                </div>
              ))}
            </div>

            <div>
              <h4 className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                Focus areas
              </h4>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {profile.focusAreas.map((f) => (
                  <Badge key={f} tone="blue">
                    {f}
                  </Badge>
                ))}
              </div>
            </div>

            {!api && (
            <div>
              <h4 className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                Recent reviews
              </h4>
              <div className="mt-3 space-y-3">
                {[
                  { name: "Omar H.", stars: 5, text: "Direct, patient and never rushed a session. My range of motion is up 18 degrees." },
                  { name: "Sofia L.", stars: 5, text: "Explained exactly why each exercise mattered, which is the reason I actually did them." },
                ].map((r) => (
                  <div key={r.name} className="rounded-2xl border border-ink-100 p-4">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={r.name} size="xs" />
                      <span className="text-xs font-bold">{r.name}</span>
                      <span className="ml-auto flex gap-0.5">
                        {Array.from({ length: r.stars }).map((_, i) => (
                          <Star key={i} size={11} className="fill-amber-500 text-amber-500" />
                        ))}
                      </span>
                    </div>
                    <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-600">
                      {r.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            )}
          </div>
        )}
      </Modal>

      {/* Booking modal */}
      {api && (
        <BookingModal
          open={!!booking}
          therapist={live.data?.therapists.find((t) => t.id === booking?.id) ?? null}
          onClose={() => setBooking(null)}
          onDone={() => {
            const name = booking?.name;
            setBooking(null);
            toast({
              title: "Appointment requested",
              body: `${name} will confirm your time shortly.`,
              tone: "success",
            });
            router.push("/patient/appointments");
          }}
        />
      )}
      <Modal
        open={!api && !!booking}
        onClose={() => setBooking(null)}
        title={`Book with ${booking?.name}`}
        subtitle={`${booking?.title} · $${booking?.rate} per session`}
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setBooking(null)}>
              Cancel
            </Button>
            <Button
              size="md"
              onClick={() => {
                const name = booking?.name;
                setBooking(null);
                toast({
                  title: "Appointment requested",
                  body: `${name} will confirm your slot shortly.`,
                  tone: "success",
                });
              }}
            >
              Request appointment
            </Button>
          </>
        }
      >
        {booking && (
          <div className="min-w-0 space-y-4">
            <SelectInput label="Consultation mode" icon={<Video size={18} />}>
              {booking.mode.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </SelectInput>

            <div>
              <p className="mb-2 text-[0.8125rem] font-semibold text-ink-700">
                Available times · next 3 days
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {["Tomorrow 09:30", "Tomorrow 14:15", "Mon 08:00", "Mon 11:00", "Mon 15:30", "Tue 07:45", "Tue 13:00", "Tue 16:30"].map(
                  (t, i) => (
                    <label
                      key={t}
                      className="cursor-pointer rounded-xl border-2 border-ink-100 px-2 py-2.5 text-center text-[0.6875rem] font-bold transition-all has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-white"
                    >
                      <input type="radio" name="slot2" defaultChecked={i === 0} className="sr-only" />
                      {t}
                    </label>
                  ),
                )}
              </div>
            </div>

            <TextArea
              label="What would you like to work on?"
              rows={3}
              placeholder="A sentence or two helps your therapist prepare."
            />
          </div>
        )}
      </Modal>
    </>
  );
}
