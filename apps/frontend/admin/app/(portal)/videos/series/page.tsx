"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Pencil, PlayCircle, Plus } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { videoListInputSchema, youtubeIdFrom, type AdminVideoCategory, type Video } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { TextInput } from "@owalter/ui/components/Field";
import { Modal } from "@owalter/ui/components/Modal";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

type Editing = { index: number | null; link: string; title: string };

/**
 * One series' videos, in the order its page shows them (plan §7.1). The
 * videos stay on YouTube; this is what the website lists and embeds. Each
 * change saves the whole list at once.
 */
export default function VideoSeriesPage() {
  const { toast } = useToast();
  const [id, setId] = useState<string | null>(null);
  const [series, setSeries] = useState<AdminVideoCategory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [errors, setErrors] = useState<{ link?: string; title?: string }>({});
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [moved, setMoved] = useState("");

  const failed = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      window.location.assign("/login?expired=1");
      return null;
    }
    return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
  };

  // `?id=` names the series. Read after load: no Suspense needed.
  useEffect(() => {
    const found = new URLSearchParams(window.location.search).get("id");
    setId(found);
    if (!api || !found) {
      setLoading(false);
      if (api) setError("No series chosen. Pick one from Videos.");
      return;
    }
    api
      .adminVideoCategories()
      .then(({ categories }) => {
        const one = categories.find((c) => c.id === found) ?? null;
        setSeries(one);
        if (!one) setError("That series isn't there any more. Pick one from Videos.");
      })
      .catch((err) => setError(failed(err)))
      .finally(() => setLoading(false));
  }, []);

  /** Saves the series' whole list; true when it saved. */
  const saveList = async (videos: Video[], done: string) => {
    if (!api || !id) return false;
    const parsed = videoListInputSchema.safeParse({ videos });
    if (!parsed.success) {
      toast({ title: "That didn't save", body: parsed.error.issues[0]?.message, tone: "warning" });
      return false;
    }
    try {
      setSeries((await api.adminSetVideos(id, parsed.data)).category);
      if (done) toast({ title: done, body: series?.published ? "The website shows it within moments." : undefined, tone: "success" });
      return true;
    } catch (err) {
      const message = failed(err);
      if (message) toast({ title: "That didn't save", body: message, tone: "warning" });
      return false;
    }
  };

  const videos = series?.videos ?? [];

  const open = (index: number | null) => {
    setErrors({});
    setConfirmRemove(false);
    const v = index === null ? null : videos[index];
    setEditing({ index, link: v ? `https://youtu.be/${v.id}` : "", title: v?.title ?? "" });
  };

  const submit = async () => {
    if (!editing) return;
    const videoId = youtubeIdFrom(editing.link);
    const next: typeof errors = {};
    if (!videoId) next.link = "Paste the video's YouTube link, like https://youtu.be/…";
    else if (videos.some((v, i) => v.id === videoId && i !== editing.index)) next.link = "That video is already in this series";
    if (editing.title.trim().length < 2) next.title = "Give the video a title";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    const list =
      editing.index === null
        ? [...videos, { id: videoId!, title: editing.title.trim(), thumbnail: null }]
        : videos.map((v, i) => (i === editing.index ? { ...v, id: videoId!, title: editing.title.trim(), thumbnail: v.id === videoId ? v.thumbnail : null } : v));
    if (await saveList(list, editing.index === null ? "Video added" : "Saved")) setEditing(null);
    setBusy(false);
  };

  const remove = async () => {
    if (editing?.index == null) return;
    setBusy(true);
    if (await saveList(videos.filter((_, i) => i !== editing.index), "Removed from the series")) setEditing(null);
    setBusy(false);
  };

  // Saves run one at a time with the newest order; if one fails, the series is reloaded so the
  // screen never keeps an order the website doesn't have (QA F12).
  const saving = useRef<Promise<void>>(Promise.resolve());
  const latestOrder = useRef<Video[]>([]);
  const reload = async () => {
    if (!api || !id) return;
    try {
      const { categories } = await api.adminVideoCategories();
      setSeries(categories.find((c) => c.id === id) ?? null);
    } catch (err) {
      setError(failed(err));
    }
  };
  const move = (index: number, by: -1 | 1) => {
    const list = [...videos];
    const [v] = list.splice(index, 1);
    list.splice(index + by, 0, v!);
    setSeries((s) => (s ? { ...s, videos: list } : s));
    latestOrder.current = list;
    setMoved(`Moved ${v!.title} ${by < 0 ? "up" : "down"}: now ${index + by + 1} of ${list.length}.`);
    saving.current = saving.current.then(async () => {
      const order = latestOrder.current;
      if (!api || !id) return;
      const parsed = videoListInputSchema.safeParse({ videos: order });
      if (!parsed.success) {
        toast({ title: "The order didn't save", body: parsed.error.issues[0]?.message, tone: "warning" });
        await reload();
        return;
      }
      try {
        const { category } = await api.adminSetVideos(id, parsed.data);
        // Only the newest order's answer replaces the list; an older one is already superseded.
        if (order === latestOrder.current) setSeries(category);
      } catch (err) {
        const message = failed(err);
        if (message) toast({ title: "The order didn't save", body: message, tone: "warning" });
        await reload();
      }
    });
  };

  const arrow = "flex h-11 w-11 items-center justify-center rounded-full text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900 disabled:pointer-events-none disabled:opacity-35";

  return (
    <>
      <Link href="/videos" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900">
        <ArrowLeft size={15} aria-hidden />
        All series
      </Link>
      <PageHeading
        title={series?.name ?? "Video series"}
        subtitle={
          series
            ? `${series.published ? `On the website at /videos/${series.slug}` : "Hidden: not on the website"}. The first video plays at the top of its page.`
            : "A series' videos, in order."
        }
        action={
          series && (
            <Button variant="magenta" size="md" onClick={() => open(null)}>
              <Plus size={16} aria-hidden />
              Add video
            </Button>
          )
        }
      />

      <Card>
        {series && videos.length > 0 && (
          <p className="border-b border-ink-100 px-4 py-3 text-xs text-ink-500 sm:px-5">
            {videos.length} {videos.length === 1 ? "video" : "videos"}, in this order.
          </p>
        )}
        {error ? (
          <p role="alert" className="p-6 text-sm text-rose-700">{error}</p>
        ) : loading ? (
          <p className="p-6 text-sm text-ink-500">Loading…</p>
        ) : !series ? null : videos.length === 0 ? (
          <EmptyState icon={<PlayCircle size={24} />} title="No videos yet" body="Add one with its YouTube link. The series page shows a poster until it has one." />
        ) : (
          <ol className="divide-y divide-ink-100">
            {videos.map((v, i) => (
              <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:flex-nowrap sm:p-5">
                <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display text-sm font-bold text-accent-ink tabular-nums">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-auto">
                  <h2 className="font-display text-base font-bold">{v.title}</h2>
                  <a
                    href={`https://youtu.be/${v.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-accent-ink underline-offset-4 hover:underline"
                  >
                    youtu.be/{v.id}
                    <ExternalLink size={11} aria-hidden />
                    <span className="sr-only">(opens YouTube)</span>
                  </a>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {!v.thumbnail && <Badge tone="neutral">Poster</Badge>}
                  <button type="button" className={arrow} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${v.title} up`}>
                    <ArrowUp size={16} aria-hidden />
                  </button>
                  <button type="button" className={arrow} disabled={i === videos.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${v.title} down`}>
                    <ArrowDown size={16} aria-hidden />
                  </button>
                  <Button variant="ghost" size="sm" onClick={() => open(i)} aria-label={`Edit ${v.title}`}>
                    <Pencil size={13} aria-hidden />
                    Edit
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        )}
        <p aria-live="polite" className="sr-only">
          {moved}
        </p>
      </Card>
      {series && videos.some((v) => !v.thumbnail) && (
        <p className="mt-3 text-xs text-ink-500">
          &ldquo;Poster&rdquo;: the website shows a branded poster until someone plays it, instead of a thumbnail from YouTube.
        </p>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.index === null ? "Add a video" : "Edit video"}
        subtitle="The video stays on YouTube; the website plays it from there."
        footer={
          <>
            {editing?.index !== null && editing?.index !== undefined && (
              <Button variant={confirmRemove ? "danger" : "ghost"} size="md" className="mr-auto" disabled={busy} onClick={() => (confirmRemove ? void remove() : setConfirmRemove(true))}>
                {confirmRemove ? "Yes, remove it" : "Remove from series"}
              </Button>
            )}
            <Button variant="ghost" size="md" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button variant="magenta" size="md" disabled={busy} onClick={() => void submit()}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </>
        }
      >
        {editing && (
          <div className="space-y-4">
            <TextInput
              name="link"
              label="YouTube link"
              type="url"
              placeholder="https://youtu.be/…"
              value={editing.link}
              error={errors.link}
              onChange={(e) => setEditing({ ...editing, link: e.target.value })}
            />
            <TextInput
              name="title"
              label="Title"
              hint="As the website should show it"
              maxLength={200}
              value={editing.title}
              error={errors.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
            />
          </div>
        )}
      </Modal>
    </>
  );
}
