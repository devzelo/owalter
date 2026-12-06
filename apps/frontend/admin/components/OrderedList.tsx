"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { Badge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { Toggle } from "@owalter/ui/components/Field";
import { Modal } from "@owalter/ui/components/Modal";
import { useToast } from "@owalter/ui/components/Toast";

type Item = { id: string; published: boolean };
export type FieldErrors = Record<string, string | undefined>;

/** What the page's API calls are, for one list. */
export type ListService<T extends Item, I> = {
  list: () => Promise<T[]>;
  create: (input: I) => Promise<unknown>;
  update: (id: string, input: I) => Promise<unknown>;
  reorder: (ids: string[]) => Promise<T[]>;
  /** Absent for lists whose items are only ever switched off (visit types). */
  remove?: (id: string) => Promise<unknown>;
};

/** How the list talks about an item being shown; the website's words by default. */
export type ListWords = {
  on: string;
  off: string;
  toggle: string;
  toggleHint: string;
  count: (shown: number, total: number) => string;
  savedOn: string;
  savedOff: string;
  empty: (noun: string) => string;
};

const WEBSITE_WORDS: ListWords = {
  on: "On the website",
  off: "Hidden",
  toggle: "Show on the website",
  toggleHint: "Hidden ones stay here, ready to show again.",
  count: (shown, total) => `${shown} of ${total} on the website, in this order.`,
  savedOn: "The website shows it within moments.",
  savedOff: "Hidden: only admins see it.",
  empty: (noun) => `The website leaves this section out until there's a ${noun} to show.`,
};

/**
 * A short website list the practice keeps in order (plan §7.1): reviews,
 * FAQs. Add, edit, show or hide, move up or down, delete. The page supplies
 * the fields; this keeps the list, the editor and the order.
 */
export function OrderedList<T extends Item, F extends { published: boolean }, I>({
  title,
  subtitle,
  noun,
  icon,
  service,
  empty,
  fromItem,
  validate,
  label,
  renderItem,
  renderFields,
  rowAction,
  editorSubtitle,
  words = WEBSITE_WORDS,
}: {
  title: string;
  subtitle: string;
  /** "review": "Add a review", "Edit review". */
  noun: string;
  icon: ReactNode;
  service: ListService<T, I> | null;
  empty: F;
  fromItem: (item: T) => F;
  validate: (form: F) => { input: I } | { errors: FieldErrors };
  /** A short name for the item, in toasts and button labels. */
  label: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /** `item`: the one being edited, as saved; null for a new one. */
  renderFields: (form: F, set: (patch: Partial<F>) => void, errors: FieldErrors, item: T | null) => ReactNode;
  /** Another action on a row, beside Edit. */
  rowAction?: (item: T) => ReactNode;
  editorSubtitle?: string;
  words?: ListWords;
}) {
  const { toast } = useToast();
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(Boolean(service));
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ item: T | null; form: F } | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [moved, setMoved] = useState("");

  const failed = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      window.location.assign("/login?expired=1");
      return null;
    }
    return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
  };

  const load = useCallback(async () => {
    if (!service) return;
    try {
      setItems(await service.list());
      setError(null);
    } catch (err) {
      setError(failed(err));
    } finally {
      setLoading(false);
    }
    // Loads once: the page's service is a module-level constant.
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const open = (item: T | null) => {
    setErrors({});
    setConfirmDelete(false);
    setEditing({ item, form: item ? fromItem(item) : empty });
  };
  const set = (patch: Partial<F>) => setEditing((cur) => (cur ? { ...cur, form: { ...cur.form, ...patch } } : cur));

  const save = async () => {
    if (!service || !editing) return;
    const checked = validate(editing.form);
    if ("errors" in checked) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      if (editing.item) await service.update(editing.item.id, checked.input);
      else await service.create(checked.input);
      toast({
        title: editing.item ? "Saved" : `${noun[0]!.toUpperCase()}${noun.slice(1)} added`,
        body: editing.form.published ? words.savedOn : words.savedOff,
        tone: "success",
      });
      setEditing(null);
      await load();
    } catch (err) {
      const message = failed(err);
      if (message) toast({ title: "That didn't save", body: message, tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!service?.remove || !editing?.item) return;
    setBusy(true);
    try {
      await service.remove(editing.item.id);
      toast({ title: "Deleted", body: editing.item.published ? "It's off the website within moments." : undefined, tone: "success" });
      setEditing(null);
      await load();
    } catch (err) {
      const message = failed(err);
      if (message) toast({ title: "That didn't delete", body: message, tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  // Saves run one at a time, each with the newest order on screen, so quick clicks can't
  // land out of order and leave the site different from the list (QA F12).
  const saving = useRef<Promise<void>>(Promise.resolve());
  const latestOrder = useRef<string[]>([]);
  const move = (index: number, by: -1 | 1) => {
    if (!service) return;
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item!);
    setItems(next);
    latestOrder.current = next.map((i) => i.id);
    setMoved(`Moved ${label(item!)} ${by < 0 ? "up" : "down"}: now ${index + by + 1} of ${next.length}.`);
    saving.current = saving.current.then(async () => {
      const order = latestOrder.current;
      try {
        const saved = await service.reorder(order);
        // Only the newest order's answer replaces the list; an older one is already superseded.
        if (order === latestOrder.current) setItems(saved);
      } catch (err) {
        const message = failed(err);
        if (message) toast({ title: "The order didn't save", body: message, tone: "warning" });
        await load();
      }
    });
  };

  const shown = items.filter((i) => i.published).length;
  const arrow = "flex h-11 w-11 items-center justify-center rounded-full text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900 disabled:pointer-events-none disabled:opacity-35";

  return (
    <>
      <PageHeading
        title={title}
        subtitle={subtitle}
        action={
          service && (
            <Button variant="magenta" size="md" onClick={() => open(null)}>
              <Plus size={16} aria-hidden />
              Add {noun}
            </Button>
          )
        }
      />

      <Card>
        {!loading && !error && items.length > 0 && (
          <p className="border-b border-ink-100 px-4 py-3 text-xs text-ink-500 sm:px-5">
            {words.count(shown, items.length)}
          </p>
        )}
        {error ? (
          <p role="alert" className="p-6 text-sm text-rose-700">{error}</p>
        ) : loading ? (
          <p className="p-6 text-sm text-ink-500">Loading…</p>
        ) : items.length === 0 ? (
          <EmptyState icon={icon} title={`No ${noun}s yet`} body={words.empty(noun)} />
        ) : (
          <ul className="divide-y divide-ink-100">
            {items.map((item, i) => (
              <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:flex-nowrap sm:p-5">
                <div className="min-w-0 flex-1 basis-full sm:basis-auto">{renderItem(item)}</div>
                <div className="flex min-w-0 flex-wrap items-center gap-1 sm:shrink-0 sm:flex-nowrap">
                  <Badge tone={item.published ? "mint" : "neutral"} dot>
                    {item.published ? words.on : words.off}
                  </Badge>
                  <button type="button" className={arrow} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${label(item)} up`}>
                    <ArrowUp size={16} aria-hidden />
                  </button>
                  <button type="button" className={arrow} disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${label(item)} down`}>
                    <ArrowDown size={16} aria-hidden />
                  </button>
                  {rowAction?.(item)}
                  <Button variant="ghost" size="sm" onClick={() => open(item)} aria-label={`Edit ${label(item)}`}>
                    <Pencil size={13} aria-hidden />
                    Edit
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p aria-live="polite" className="sr-only">
          {moved}
        </p>
      </Card>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        size="lg"
        title={editing?.item ? `Edit ${noun}` : `Add a ${noun}`}
        subtitle={editorSubtitle}
        footer={
          <>
            {editing?.item && service?.remove && (
              <Button
                variant={confirmDelete ? "danger" : "ghost"}
                size="md"
                className="mr-auto"
                disabled={busy}
                onClick={() => (confirmDelete ? void remove() : setConfirmDelete(true))}
              >
                {confirmDelete ? "Yes, delete it" : "Delete"}
              </Button>
            )}
            <Button variant="ghost" size="md" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button variant="magenta" size="md" disabled={busy} onClick={() => void save()}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </>
        }
      >
        {editing && (
          <div className="space-y-4">
            {renderFields(editing.form, set, errors, editing.item)}
            <div className="border-t border-ink-100">
              <Toggle
                label={words.toggle}
                description={words.toggleHint}
                checked={editing.form.published}
                onChange={(published) => set({ published } as Partial<F>)}
              />
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

/** A form's errors from a failed contract check: the first message per field. */
export function errorsFrom(issues: readonly { path: readonly PropertyKey[]; message: string }[]): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}
