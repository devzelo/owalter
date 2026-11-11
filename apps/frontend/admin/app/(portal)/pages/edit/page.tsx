"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Braces, RotateCcw, Search, Type } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { PAGE_TOKENS, SITE_PAGES, checkPageText, type PageField, type SitePageId } from "@owalter/contracts";
import { PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { TextArea, TextInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

const isPage = (id: string | null): id is SitePageId => Boolean(id && Object.hasOwn(SITE_PAGES, id));
const GROUPS = [
  { prefix: "hero.", title: "Top of the page", icon: <Type size={17} /> },
  { prefix: "seo.", title: "Search results", icon: <Search size={17} /> },
];

/**
 * One page's text (plan §7.1): each field as the site shows it, with its
 * original wording to go back to. Placeholders like {practitioner} are
 * filled in on the website, so details and counts stay current.
 */
export default function PageTextEditor() {
  const { toast } = useToast();
  const [page, setPage] = useState<SitePageId | null>(null);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // `?id=` names the page. Read after load: no Suspense needed.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!isPage(id)) {
      setLoading(false);
      return;
    }
    setPage(id);
    if (!api) {
      setLoading(false);
      return;
    }
    api
      .adminPageText()
      .then(({ pages }) => setSaved(pages[id] ?? {}))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
        else toast({ title: "Couldn't open the page", body: err instanceof ApiError ? err.message : undefined, tone: "warning" });
      })
      .finally(() => setLoading(false));
  }, [toast]);

  const fields: Record<string, PageField> = useMemo(() => (page ? SITE_PAGES[page].fields : {}), [page]);
  const value = (key: string) => form[key] ?? saved[key] ?? fields[key]!.original;
  const changes = Object.keys(fields).filter((key) => value(key) !== (saved[key] ?? fields[key]!.original));

  const save = async () => {
    if (!api || !page) return;
    const body = Object.fromEntries(changes.map((key) => [key, value(key) === fields[key]!.original ? null : value(key)]));
    const problems = checkPageText(page, body);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setBusy(true);
    try {
      const { pages } = await api.adminUpdatePageText(page, { fields: body });
      setSaved(pages[page] ?? {});
      setForm({});
      toast({ title: "Saved", body: "The website shows it within moments.", tone: "success" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
      else toast({ title: "That didn't save", body: err instanceof ApiError ? err.message : "Please try again.", tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="text-sm text-ink-500">Opening…</p>;
  if (!page) {
    return (
      <Card>
        <p role="alert" className="p-6 text-sm text-rose-700">
          There&apos;s no such page. <Link href="/pages" className="font-semibold underline">Back to Pages</Link>
        </p>
      </Card>
    );
  }

  return (
    <>
      <Link href="/pages" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900">
        <ArrowLeft size={15} aria-hidden />
        All pages
      </Link>
      <PageHeading
        title={SITE_PAGES[page].name}
        subtitle={`orlandowalters.com${SITE_PAGES[page].path}`}
        action={
          <Button variant="magenta" size="md" disabled={busy || changes.length === 0} onClick={() => void save()}>
            {busy ? "Saving…" : changes.length ? `Save ${changes.length} change${changes.length === 1 ? "" : "s"}` : "Saved"}
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          {GROUPS.map((group) => {
            const keys = Object.keys(fields).filter((k) => k.startsWith(group.prefix));
            if (keys.length === 0) return null;
            return (
              <Card key={group.prefix}>
                <CardHeader title={group.title} icon={group.icon} />
                <CardBody className="space-y-5">
                  {keys.map((key) => {
                    const field = fields[key]!;
                    const edited = value(key) !== field.original;
                    const props = {
                      name: key,
                      label: field.label,
                      hint: field.hint,
                      maxLength: field.max,
                      value: value(key),
                      error: errors[key],
                      onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value })),
                    };
                    return (
                      <div key={key}>
                        {field.multiline ? <TextArea rows={3} {...props} /> : <TextInput {...props} />}
                        {edited && (
                          <div className="mt-2 flex flex-wrap items-start gap-x-3 gap-y-1 rounded-xl bg-ink-50 px-3 py-2">
                            <p className="min-w-0 flex-1 text-xs leading-relaxed text-ink-600">
                              <span className="font-semibold">Original:</span> {field.original}
                            </p>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setForm((f) => ({ ...f, [key]: field.original }))}
                              aria-label={`Put back the original ${field.label.toLowerCase()}`}
                            >
                              <RotateCcw size={13} aria-hidden />
                              Put back
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </CardBody>
              </Card>
            );
          })}
        </div>

        <aside className="min-w-0">
          <Card>
            <CardHeader title="Placeholders" icon={<Braces size={17} />} subtitle="Filled in on the website, so they stay current" />
            <CardBody>
              <dl className="space-y-2 text-xs text-ink-600">
                {Object.entries(PAGE_TOKENS).map(([token, what]) => (
                  <div key={token} className="flex flex-wrap gap-x-2">
                    <dt className="font-mono font-semibold text-ink-900">{`{${token}}`}</dt>
                    <dd>{what}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-xs leading-relaxed text-ink-500">Counts are only filled in on the pages that show them.</p>
            </CardBody>
          </Card>
        </aside>
      </div>
    </>
  );
}
