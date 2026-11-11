"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Library, X } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { RESOURCE_AREA_LABELS, type ResourceHub } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { SelectInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

type Option = { value: string; label: string; shown: boolean };
type Options = { posts: Option[]; episodes: Option[]; series: Option[] };

const MAX = { posts: 8, episodes: 8, series: 6 };
const arrow =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900 disabled:pointer-events-none disabled:opacity-35";

/** An ordered choice of a few items, from what's in the admin portal. */
function PickList({
  label,
  where,
  noun,
  chosen,
  options,
  max,
  onChange,
}: {
  label: string;
  /** Which part of the page, for the controls' names: "for Knee & hip". */
  where: string;
  noun: string;
  chosen: string[];
  options: Option[];
  max: number;
  onChange: (next: string[]) => void;
}) {
  const byValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);
  const move = (i: number, by: -1 | 1) => {
    const next = [...chosen];
    const [v] = next.splice(i, 1);
    next.splice(i + by, 0, v!);
    onChange(next);
  };
  const addable = options.filter((o) => o.shown && !chosen.includes(o.value));
  return (
    <div className="min-w-0">
      <h3 className="text-sm font-semibold text-ink-800">{label}</h3>
      {chosen.length === 0 ? (
        <p className="mt-1.5 text-xs text-ink-500">None: this part is left out.</p>
      ) : (
        <ol className="mt-2 divide-y divide-ink-100 rounded-2xl border border-ink-100">
          {chosen.map((value, i) => {
            const o = byValue.get(value);
            const name = o?.label ?? value;
            return (
              <li key={value} className="flex items-center gap-1 py-1 pr-1 pl-3">
                <span className="min-w-0 flex-1 py-1.5 text-[0.8125rem] text-ink-800">
                  {name}
                  {!o?.shown && (
                    <Badge tone="amber" className="ml-2 align-middle">
                      Not on the website
                    </Badge>
                  )}
                </span>
                <button type="button" className={arrow} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${name} up, ${where}`}>
                  <ArrowUp size={15} aria-hidden />
                </button>
                <button type="button" className={arrow} disabled={i === chosen.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${name} down, ${where}`}>
                  <ArrowDown size={15} aria-hidden />
                </button>
                <button type="button" className={arrow} onClick={() => onChange(chosen.filter((v) => v !== value))} aria-label={`Remove ${name} ${where}`}>
                  <X size={15} aria-hidden />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {chosen.length < max && addable.length > 0 && (
        <SelectInput
          aria-label={`Add ${noun} ${where}`}
          wrapClassName="mt-2"
          value=""
          onChange={(e) => e.target.value && onChange([...chosen, e.target.value])}
        >
          <option value="">Add {noun}…</option>
          {addable.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SelectInput>
      )}
    </div>
  );
}

/**
 * The Resource Hub's curated links (plan §7.1): for each area the practice
 * treats, the articles and episodes the Programs page suggests; and the video
 * series the Exercises page offers to follow along with. Hidden ones keep
 * their place but stay off the pages until shown again.
 */
export default function ResourceHubPage() {
  const { toast } = useToast();
  const [hub, setHub] = useState<ResourceHub | null>(null);
  const [options, setOptions] = useState<Options>({ posts: [], episodes: [], series: [] });
  const [loading, setLoading] = useState(Boolean(api));
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!api) return;
    Promise.all([api.adminResourceHub(), api.adminArticles(), api.adminEpisodes(), api.adminVideoCategories()])
      .then(([saved, { articles }, { episodes }, { categories }]) => {
        setHub(saved.hub);
        setOptions({
          posts: articles.map((a) => ({ value: a.slug, label: a.title, shown: a.status === "published" })).sort((a, b) => a.label.localeCompare(b.label)),
          episodes: episodes.map((e) => ({ value: e.slug, label: `S${e.season} E${e.episode} · ${e.title}`, shown: e.published })),
          series: categories.map((c) => ({ value: c.slug, label: c.name, shown: c.published })),
        });
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
        else setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      })
      .finally(() => setLoading(false));
  }, []);

  const change = (next: ResourceHub) => {
    setHub(next);
    setDirty(true);
  };

  const save = async () => {
    if (!api || !hub) return;
    setBusy(true);
    try {
      setHub((await api.adminUpdateResourceHub(hub)).hub);
      setDirty(false);
      toast({ title: "Saved", body: "The Programs and Exercises pages show it within moments.", tone: "success" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
      else toast({ title: "That didn't save", body: err instanceof ApiError ? err.message : "Please try again.", tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  const saveButton = (
    <Button variant="magenta" size="md" disabled={busy || !dirty} onClick={() => void save()}>
      {busy ? "Saving…" : dirty ? "Save changes" : "Saved"}
    </Button>
  );

  return (
    <>
      <PageHeading
        title="Resource Hub"
        subtitle="What the Programs page suggests for each area the practice treats, and the series the Exercises page offers. The hub's front page lists the newest of everything by itself."
        action={hub && saveButton}
      />
      {error ? (
        <Card>
          <p role="alert" className="p-6 text-sm text-rose-700">{error}</p>
        </Card>
      ) : loading || !hub ? (
        <Card>
          <p className="p-6 text-sm text-ink-500">{loading ? "Loading…" : "Not connected to the Owalter API."}</p>
        </Card>
      ) : (
        <div className="space-y-6">
          <h2 className="flex items-center gap-3 text-xs font-bold tracking-[0.14em] text-ink-600 uppercase">
            <span aria-hidden className="h-px w-6 bg-accent" />
            Programs page
          </h2>
          <div className="grid gap-6 lg:grid-cols-2">
            {hub.areas.map((area, i) => {
              const setArea = (patch: Partial<typeof area>) => change({ ...hub, areas: hub.areas.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
              return (
                <Card key={area.id} className="min-w-0">
                  <CardHeader title={RESOURCE_AREA_LABELS[area.id]} />
                  <CardBody className="space-y-5">
                    <PickList label="Articles" where={`for ${RESOURCE_AREA_LABELS[area.id]}`} noun="an article" chosen={area.posts} options={options.posts} max={MAX.posts} onChange={(posts) => setArea({ posts })} />
                    <PickList label="Podcast episodes" where={`for ${RESOURCE_AREA_LABELS[area.id]}`} noun="an episode" chosen={area.episodes} options={options.episodes} max={MAX.episodes} onChange={(episodes) => setArea({ episodes })} />
                  </CardBody>
                </Card>
              );
            })}
          </div>

          <h2 className="flex items-center gap-3 pt-2 text-xs font-bold tracking-[0.14em] text-ink-600 uppercase">
            <span aria-hidden className="h-px w-6 bg-accent" />
            Exercises page
          </h2>
          <Card>
            <CardHeader title="Follow-along video series" icon={<Library size={17} />} subtitle="Shown under the core routine, in this order" />
            <CardBody>
              <PickList label="Series" where="for the Exercises page" noun="a series" chosen={hub.exerciseSeries} options={options.series} max={MAX.series} onChange={(exerciseSeries) => change({ ...hub, exerciseSeries })} />
            </CardBody>
          </Card>
          <div className="flex justify-end">{saveButton}</div>
        </div>
      )}
    </>
  );
}
