"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Eye, Pencil } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { articleBlocksToText, articleTextToBlocks, episodeInputSchema, type AdminEpisode } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { TextArea, TextInput, Toggle } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { BlocksPreview, FormatGuide } from "@/components/BlockText";
import { api } from "@/lib/api";
import { slugify } from "@/lib/slug";
import { useWarnBeforeLeaving } from "@/lib/unsaved";

type Form = {
  title: string;
  slug: string;
  season: string;
  episode: string;
  isoDate: string;
  listenUrl: string;
  minutes: string;
  notes: string;
  published: boolean;
};
type Errors = Partial<Record<keyof Form, string>>;

const EMPTY: Form = { title: "", slug: "", season: "", episode: "", isoDate: "", listenUrl: "", minutes: "", notes: "", published: true };
const minutesOf = (seconds: number | null) => (seconds ? String(Math.max(1, Math.round(seconds / 60))) : "");
const fromEpisode = (e: AdminEpisode): Form => ({
  title: e.title,
  slug: e.slug,
  season: String(e.season),
  episode: String(e.episode),
  isoDate: e.isoDate,
  listenUrl: e.listenUrl,
  minutes: minutesOf(e.durationSeconds),
  notes: articleBlocksToText(e.notes),
  published: e.published,
});
/** "s2e7-the-real-reason-your-shoulder": the old site's style. */
const autoSlug = (f: Pick<Form, "season" | "episode" | "title">) =>
  `s${f.season || "0"}e${f.episode || "0"}-${slugify(f.title).slice(0, 40).replace(/-+$/, "")}`.replace(/-$/, "");
const number = (v: string) => (v.trim() === "" ? Number.NaN : Number(v));
/** Form keys for the contract's: the length is entered in minutes. */
const FIELD: Record<string, keyof Form> = { durationSeconds: "minutes" };

/**
 * One podcast episode (plan §7.1): where it is on rss.com, its place in the
 * show, and its notes. Shown on the website, its web address is fixed.
 */
export default function EpisodeEditorPage() {
  const { toast } = useToast();
  const [id, setId] = useState<string | null>(null);
  const [episode, setEpisode] = useState<AdminEpisode | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // `?id=` opens an episode; without it, a new one. Read after load: no Suspense needed.
  useEffect(() => {
    const found = new URLSearchParams(window.location.search).get("id");
    setId(found);
    if (!found || !api) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    api
      .adminEpisode(found)
      .then(({ episode: e }) => {
        setEpisode(e);
        setForm(fromEpisode(e));
        setSlugTouched(true);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
        // No form until it loads: a blank one would save over the episode (QA F9).
        else setLoadError(err instanceof ApiError ? err.message : "Check your connection and try again.");
      })
      .finally(() => setLoading(false));
  }, [attempt]);

  const blocks = useMemo(() => articleTextToBlocks(form.notes), [form.notes]);
  // Unsaved: anything different from the episode as last loaded or saved.
  useWarnBeforeLeaving(!loading && !loadError && JSON.stringify(form) !== JSON.stringify(episode ? fromEpisode(episode) : EMPTY));
  const fixed = Boolean(episode?.published);
  const set = (patch: Partial<Form>) =>
    setForm((f) => {
      const next = { ...f, ...patch };
      return slugTouched || fixed ? next : { ...next, slug: autoSlug(next) };
    });

  const failed = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      window.location.assign("/login?expired=1");
      return;
    }
    if (err instanceof ApiError && err.code === "invalid_state") setErrors({ slug: err.message });
    toast({ title: "That didn't save", body: err instanceof ApiError ? err.message : "Please try again.", tone: "warning" });
  };

  const save = async () => {
    if (!api) return;
    // An unchanged length keeps its exact seconds; a new one is whole minutes.
    const seconds =
      episode && form.minutes === minutesOf(episode.durationSeconds) ? episode.durationSeconds : form.minutes.trim() ? number(form.minutes) * 60 : null;
    const parsed = episodeInputSchema.safeParse({
      title: form.title,
      slug: form.slug,
      season: number(form.season),
      episode: number(form.episode),
      isoDate: form.isoDate,
      listenUrl: form.listenUrl,
      durationSeconds: seconds,
      notes: blocks,
      published: form.published,
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = FIELD[String(issue.path[0])] ?? (String(issue.path[0]) as keyof Form);
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { episode: saved } = id ? await api.adminUpdateEpisode(id, parsed.data) : await api.adminCreateEpisode(parsed.data);
      setEpisode(saved);
      setForm(fromEpisode(saved));
      setSlugTouched(true);
      if (!id) {
        setId(saved.id);
        window.history.replaceState(null, "", `/podcast/edit?id=${saved.id}`);
      }
      toast({ title: saved.published ? "Saved, and on the website" : "Saved, hidden", body: saved.published ? "The website shows it within moments." : "Only admins see it.", tone: "success" });
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!api || !episode) return;
    setBusy(true);
    try {
      await api.adminDeleteEpisode(episode.id);
      toast({ title: "Episode deleted", body: episode.published ? "It's off the website within moments." : undefined, tone: "success" });
      window.location.assign("/podcast");
    } catch (err) {
      failed(err);
      setBusy(false);
    }
  };

  if (loading) return <p className="text-sm text-ink-500">Opening…</p>;
  if (loadError) {
    return (
      <Card>
        <CardBody>
          <p role="alert" className="text-sm text-rose-700">
            Couldn&apos;t open the episode. {loadError}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="magenta" size="md" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </Button>
            <Button variant="ghost" size="md" href="/podcast">
              All episodes
            </Button>
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <>
      <Link href="/podcast" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900">
        <ArrowLeft size={15} aria-hidden />
        All episodes
      </Link>
      <PageHeading
        title={episode ? "Edit episode" : "New episode"}
        subtitle={!episode ? "Publish it on rss.com first, then add it here." : episode.published ? "On the website. Saving updates it there." : "Hidden: not on the website."}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardBody className="grid gap-4 sm:grid-cols-6">
              <TextInput name="title" label="Title" maxLength={200} wrapClassName="sm:col-span-6" value={form.title} error={errors.title} onChange={(e) => set({ title: e.target.value })} />
              <TextInput name="season" label="Season" type="number" inputMode="numeric" min={1} max={99} wrapClassName="sm:col-span-2" value={form.season} error={errors.season} onChange={(e) => set({ season: e.target.value })} />
              <TextInput name="episode" label="Episode" type="number" inputMode="numeric" min={1} max={999} wrapClassName="sm:col-span-2" value={form.episode} error={errors.episode} onChange={(e) => set({ episode: e.target.value })} />
              <TextInput name="minutes" label="Length (minutes)" type="number" inputMode="numeric" min={1} wrapClassName="sm:col-span-2" value={form.minutes} error={errors.minutes} onChange={(e) => set({ minutes: e.target.value })} />
              <TextInput
                name="listenUrl"
                label="rss.com link"
                type="url"
                placeholder="https://rss.com/podcasts/theowpodcast/…"
                hint="The episode's own page on rss.com: the website's player needs it"
                wrapClassName="sm:col-span-4"
                value={form.listenUrl}
                error={errors.listenUrl}
                onChange={(e) => set({ listenUrl: e.target.value })}
              />
              <TextInput name="isoDate" label="Released" type="date" wrapClassName="sm:col-span-2" value={form.isoDate} error={errors.isoDate} onChange={(e) => set({ isoDate: e.target.value })} />
              <TextInput
                name="slug"
                label="Web address"
                wrapClassName="sm:col-span-6"
                hint={fixed ? "Fixed while it's on the website, so links keep working" : `orlandowalters.com/podcasts/${form.slug || "…"}`}
                readOnly={fixed}
                maxLength={120}
                value={form.slug}
                error={errors.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm((f) => ({ ...f, slug: e.target.value }));
                }}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Show notes"
              subtitle="Optional"
              icon={preview ? <Eye size={17} /> : <Pencil size={17} />}
              action={
                <Button variant="ghost" size="sm" onClick={() => setPreview((p) => !p)}>
                  {preview ? "Edit" : "Preview"}
                </Button>
              }
            />
            <CardBody>
              {preview ? (
                <BlocksPreview blocks={blocks} />
              ) : (
                <TextArea
                  name="notes"
                  aria-label="Show notes"
                  rows={12}
                  value={form.notes}
                  onChange={(e) => set({ notes: e.target.value })}
                  className="font-mono text-[0.8125rem] leading-relaxed"
                />
              )}
            </CardBody>
          </Card>
        </div>

        <aside className="min-w-0 space-y-6">
          <Card>
            <CardHeader
              title="Publishing"
              action={episode ? <Badge tone={episode.published ? "mint" : "neutral"} dot>{episode.published ? "On the website" : "Hidden"}</Badge> : undefined}
            />
            <CardBody className="space-y-3">
              <Toggle
                label="Show on the website"
                description="Hidden ones stay here, ready to show."
                checked={form.published}
                onChange={(published) => setForm((f) => ({ ...f, published }))}
              />
              <Button variant="magenta" size="md" fullWidth disabled={busy} onClick={() => void save()}>
                {busy ? "Saving…" : "Save"}
              </Button>
              {episode && (
                <Button variant={confirmDelete ? "danger" : "ghost"} size="md" fullWidth disabled={busy} onClick={() => (confirmDelete ? void remove() : setConfirmDelete(true))}>
                  {confirmDelete ? "Yes, delete the episode" : "Delete episode"}
                </Button>
              )}
            </CardBody>
          </Card>
          <FormatGuide />
        </aside>
      </div>
    </>
  );
}
