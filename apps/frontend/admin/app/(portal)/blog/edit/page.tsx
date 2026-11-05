"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarClock, Eye, Pencil, Send, Undo2 } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import {
  ARTICLE_CATEGORIES,
  articleBlocksToText,
  articleInputSchema,
  articleTextToBlocks,
  type AdminArticle,
  type ArticleBlock,
} from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { SelectInput, TextArea, TextInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

type Form = { title: string; slug: string; subtitle: string; excerpt: string; category: string; author: string; image: string; text: string };
type Errors = Partial<Record<keyof Form | "body", string>>;

const EMPTY: Form = { title: "", slug: "", subtitle: "", excerpt: "", category: "", author: "Dr. Orlando Walters", image: "", text: "" };
const fromArticle = (a: AdminArticle): Form => ({
  title: a.title,
  slug: a.slug,
  subtitle: a.subtitle ?? "",
  excerpt: a.excerpt,
  category: a.category,
  author: a.author,
  image: a.image ?? "",
  text: articleBlocksToText(a.body),
});
/** "Why your knee clicks" → "why-your-knee-clicks". */
const slugify = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const STATUS = { draft: { label: "Draft", tone: "neutral" }, scheduled: { label: "Scheduled", tone: "amber" }, published: { label: "Published", tone: "mint" } } as const;

/**
 * Writing an article (plan §7.1). The body is plain text with a few marks
 * (shown beside it); a preview shows how it'll read. Saving keeps the
 * article where it is (a draft stays a draft, a live one is updated on the
 * site); publishing and scheduling are their own buttons.
 */
export default function ArticleEditorPage() {
  const { toast } = useToast();
  const [id, setId] = useState<string | null>(null);
  const [article, setArticle] = useState<AdminArticle | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [scheduleAt, setScheduleAt] = useState(() => localInput(new Date(Date.now() + 86_400_000)));

  // `?id=` opens an article; without it, a new one. Read after load: no Suspense needed.
  useEffect(() => {
    const found = new URLSearchParams(window.location.search).get("id");
    setId(found);
    if (!found || !api) {
      setLoading(false);
      return;
    }
    api
      .adminArticle(found)
      .then(({ article: a }) => {
        setArticle(a);
        setForm(fromArticle(a));
        setSlugTouched(true);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
        else toast({ title: "Couldn't open the article", body: err instanceof ApiError ? err.message : undefined, tone: "warning" });
      })
      .finally(() => setLoading(false));
  }, [toast]);

  const blocks = useMemo(() => articleTextToBlocks(form.text), [form.text]);
  const live = Boolean(article?.publishAt);
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  const input = () => ({
    title: form.title,
    slug: form.slug,
    subtitle: form.subtitle.trim() || null,
    excerpt: form.excerpt,
    category: form.category,
    author: form.author,
    image: form.image.trim() || null,
    body: blocks,
  });

  const failed = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      window.location.assign("/login?expired=1");
      return;
    }
    if (err instanceof ApiError && (err.code === "invalid_state" || err.code === "invalid_input")) setErrors({ slug: err.code === "invalid_state" ? err.message : undefined, body: err.code === "invalid_input" ? err.message : undefined });
    toast({ title: "That didn't save", body: err instanceof ApiError ? err.message : "Please try again.", tone: "warning" });
  };

  /** Saves the text; returns the article as saved, or null. */
  const save = async (): Promise<AdminArticle | null> => {
    if (!api) return null;
    const parsed = articleInputSchema.safeParse(input());
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] === "body" ? "body" : (String(issue.path[0]) as keyof Form);
        next[key] ??= issue.message;
      }
      setErrors(next);
      return null;
    }
    setErrors({});
    setBusy(true);
    try {
      const { article: saved } = id ? await api.adminUpdateArticle(id, parsed.data) : await api.adminCreateArticle(parsed.data);
      setArticle(saved);
      if (!id) {
        setId(saved.id);
        window.history.replaceState(null, "", `/blog/edit?id=${saved.id}`);
      }
      return saved;
    } catch (err) {
      failed(err);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const publish = async (at?: string) => {
    const saved = await save();
    if (!saved || !api) return;
    setBusy(true);
    try {
      const { article: done } = await api.adminPublishArticle(saved.id, at ? { publishAt: new Date(at).toISOString() } : {});
      setArticle(done);
      toast({ title: done.status === "scheduled" ? `Scheduled for ${when(done.publishAt!)}` : "Published", body: done.status === "published" ? "It's on the website now." : undefined, tone: "success" });
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };

  const unpublish = async () => {
    if (!api || !article) return;
    setBusy(true);
    try {
      const { article: done } = await api.adminUnpublishArticle(article.id);
      setArticle(done);
      toast({ title: "Taken off the website", body: "It's a draft again.", tone: "success" });
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="text-sm text-ink-500">Opening…</p>;

  return (
    <>
      <Link href="/blog" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900">
        <ArrowLeft size={15} aria-hidden />
        All articles
      </Link>
      <PageHeading
        title={article ? "Edit article" : "New article"}
        subtitle={
          !article
            ? "Saved as a draft until you publish it."
            : article.status === "draft"
              ? "A draft: not on the website."
              : article.status === "scheduled"
                ? `Scheduled: goes live ${when(article.publishAt!)}.`
                : "On the website. Saving updates it there."
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <TextInput
                name="title"
                label="Title"
                maxLength={160}
                wrapClassName="sm:col-span-2"
                value={form.title}
                error={errors.title}
                onChange={(e) => set({ title: e.target.value, ...(slugTouched || live ? {} : { slug: slugify(e.target.value) }) })}
              />
              <TextInput
                name="slug"
                label="Web address"
                hint={live ? "Fixed while it's on the website or scheduled, so links keep working" : `orlandowalters.com/blog/${form.slug || "…"}`}
                readOnly={live}
                maxLength={120}
                value={form.slug}
                error={errors.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set({ slug: e.target.value });
                }}
              />
              <SelectInput name="category" label="Category" value={form.category} error={errors.category} onChange={(e) => set({ category: e.target.value })}>
                <option value="" disabled>
                  Pick one
                </option>
                {ARTICLE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </SelectInput>
              <TextInput name="subtitle" label="Subtitle (optional)" maxLength={200} wrapClassName="sm:col-span-2" value={form.subtitle} onChange={(e) => set({ subtitle: e.target.value })} />
              <div className="sm:col-span-2">
                <TextArea name="excerpt" label="Summary" hint="Shown in listings and search results." rows={2} maxLength={600} value={form.excerpt} error={errors.excerpt} onChange={(e) => set({ excerpt: e.target.value })} />
              </div>
              <TextInput name="author" label="Author" maxLength={80} value={form.author} error={errors.author} onChange={(e) => set({ author: e.target.value })} />
              <TextInput name="image" label="Cover image (optional)" placeholder="/images/blog/name-cover.webp" value={form.image} error={errors.image} onChange={(e) => set({ image: e.target.value })} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Article"
              subtitle={`${blocks.length} block${blocks.length === 1 ? "" : "s"}`}
              icon={preview ? <Eye size={17} /> : <Pencil size={17} />}
              action={
                <Button variant="ghost" size="sm" onClick={() => setPreview((p) => !p)}>
                  {preview ? "Edit" : "Preview"}
                </Button>
              }
            />
            <CardBody>
              {preview ? (
                <Preview blocks={blocks} />
              ) : (
                <TextArea
                  name="body"
                  aria-label="Article text"
                  rows={22}
                  value={form.text}
                  error={errors.body}
                  onChange={(e) => set({ text: e.target.value })}
                  className="font-mono text-[0.8125rem] leading-relaxed"
                />
              )}
            </CardBody>
          </Card>
        </div>

        <aside className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Publishing" action={article ? <Badge tone={STATUS[article.status].tone} dot>{STATUS[article.status].label}</Badge> : undefined} />
            <CardBody className="space-y-3">
              <Button variant="outline" size="md" fullWidth disabled={busy} onClick={() => void save().then((s) => s && toast({ title: live ? "Saved, and updated on the website" : "Draft saved", tone: "success" }))}>
                {live ? "Save changes" : "Save draft"}
              </Button>
              {article?.status !== "published" && (
                <Button variant="magenta" size="md" fullWidth disabled={busy} onClick={() => void publish()}>
                  <Send size={15} aria-hidden />
                  Publish now
                </Button>
              )}
              {article?.status !== "published" && (
                <div className="rounded-2xl border border-ink-100 p-3">
                  <TextInput name="publishAt" label="Or publish on" type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
                  <Button variant="ghost" size="sm" fullWidth className="mt-2" disabled={busy || !scheduleAt || new Date(scheduleAt) <= new Date()} onClick={() => void publish(scheduleAt)}>
                    <CalendarClock size={14} aria-hidden />
                    Schedule
                  </Button>
                </div>
              )}
              {live && (
                <Button variant="ghost" size="md" fullWidth disabled={busy} onClick={() => void unpublish()}>
                  <Undo2 size={15} aria-hidden />
                  {article?.status === "scheduled" ? "Cancel the schedule" : "Take off the website"}
                </Button>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="How to format" />
            <CardBody>
              <dl className="space-y-2 text-xs text-ink-600">
                {[
                  ["A blank line", "starts a new paragraph"],
                  ["## Heading", "a section heading"],
                  ["### Subheading", "a smaller heading"],
                  ["> Quote", "a highlighted quote"],
                  ["- Item", "a bulleted list (one per line)"],
                  ["1. Item", "a numbered list"],
                  ["[words](https://…)", "a link"],
                  ["![description](/images/…)", "an image"],
                  ["https://youtu.be/…", "a video, on its own line"],
                  ["\\3. Text", "a paragraph that starts like a list"],
                ].map(([mark, what]) => (
                  <div key={mark} className="flex flex-wrap gap-x-2">
                    <dt className="font-mono font-semibold text-ink-900">{mark}</dt>
                    <dd>{what}</dd>
                  </div>
                ))}
              </dl>
            </CardBody>
          </Card>
        </aside>
      </div>
    </>
  );
}

/** Roughly how the site will show it: the website's own styles decide the rest. */
function Preview({ blocks }: { blocks: ArticleBlock[] }) {
  if (blocks.length === 0) return <p className="text-sm text-ink-500">Nothing written yet.</p>;
  const text = (t: string) => t.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  return (
    <div className="max-w-[42rem] space-y-4 text-[0.9375rem] leading-relaxed text-ink-700">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "h2":
            return <h2 key={i} className="pt-2 font-display text-xl font-bold text-ink-900">{text(b.text)}</h2>;
          case "h3":
            return <h3 key={i} className="font-display text-lg font-bold text-ink-900">{text(b.text)}</h3>;
          case "quote":
            return <blockquote key={i} className="border-l-4 border-accent pl-4 italic">{text(b.text)}</blockquote>;
          case "ul":
            return <ul key={i} className="list-disc space-y-1 pl-6">{b.items.map((item, j) => <li key={j}>{text(item)}</li>)}</ul>;
          case "ol":
            return <ol key={i} className="list-decimal space-y-1 pl-6">{b.items.map((item, j) => <li key={j}>{text(item)}</li>)}</ol>;
          case "img":
            return <p key={i} className="rounded-xl bg-ink-50 px-4 py-6 text-center text-xs text-ink-500">Image: {b.alt || b.src}</p>;
          case "video":
            return <p key={i} className="rounded-xl bg-ink-50 px-4 py-6 text-center text-xs text-ink-500">YouTube video {b.id}{b.title ? `: ${b.title}` : ""}</p>;
          default:
            return <p key={i}>{text(b.text)}</p>;
        }
      })}
    </div>
  );
}
