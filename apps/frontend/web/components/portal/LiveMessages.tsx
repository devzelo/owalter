"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Lock, MessageSquare, Send } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { MESSAGE_MAX, sendMessageInputSchema, type ChatMessage, type MessageThread } from "@owalter/contracts";
import { Avatar } from "@owalter/ui/components/Avatar";
import { EmptyState, PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { useToast } from "@owalter/ui/components/Toast";
import { cn } from "@owalter/ui/lib/utils";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { api } from "@/lib/api";
import { formatDay, formatTime, relativeDay } from "@/lib/appointments";
import { notificationAge } from "@/lib/notifications";
import { messagesChanged } from "@/lib/use-unread-messages";
import { apiErrorMessage, redirectIfSessionEnded, useApi } from "@/lib/use-api";
import { usePractice } from "@/components/practice/PracticeProvider";

/** How often an open conversation checks for new messages, while the tab is in view. */
const THREAD_POLL_MS = 8_000;
const LIST_POLL_MS = 30_000;

type Role = "patient" | "therapist";

/**
 * Messages, live (plan §6.4): a patient and the therapists in their care, or
 * a therapist and their patients. Sealed when stored; the other side gets a
 * notice-only email when a conversation goes unread.
 */
export function LiveMessages({ role }: { role: Role }) {
  const threads = useApi(api?.messageThreads ?? null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pane, setPane] = useState<"list" | "thread">("list");
  const { refresh } = threads; // stable: useApi memoises it once
  const list = threads.data?.threads ?? [];
  const active = list.find((t) => t.with.id === activeId) ?? null;

  // `?with=<id>` opens that conversation (linked from a record or an appointment).
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("with");
    if (id) {
      setActiveId(id);
      setPane("thread");
    }
  }, []);
  // Wide screens open the most recent conversation straight away.
  useEffect(() => {
    if (!activeId && list[0] && window.matchMedia("(min-width: 768px)").matches) setActiveId(list[0].with.id);
  }, [activeId, list]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, LIST_POLL_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const refreshList = useCallback(() => {
    void refresh();
    messagesChanged();
  }, [refresh]);

  return (
    <>
      <PageHeading
        title="Messages"
        subtitle={
          role === "patient"
            ? "Write to the therapists you're seeing. Sealed when stored."
            : "Your patients' messages. Sealed when stored, and kept with their record."
        }
        crumbs={[{ label: role === "patient" ? "Patient" : "Therapist", href: `/${role}` }, { label: "Messages" }]}
      />

      <div className="flex h-[38rem] min-h-[30rem] overflow-hidden rounded-2xl border border-ink-100 bg-white lg:h-[calc(100dvh-20rem)]">
        {/* ------------------------------ Thread list ----------------------------- */}
        <aside
          aria-label="Conversations"
          className={cn("flex w-full shrink-0 flex-col border-r border-ink-100 md:w-[19rem] lg:w-[21rem]", pane === "thread" && "hidden md:flex")}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-ink-100 p-4">
            <h2 className="font-display text-sm font-bold">Conversations</h2>
            {(threads.data?.unread ?? 0) > 0 && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-[0.6875rem] font-bold text-white">{threads.data!.unread} unread</span>
            )}
          </div>
          <div className="scroll-slim flex-1 overflow-y-auto">
            {threads.error ? (
              <ErrorState message={threads.error} onRetry={() => void threads.refresh()} />
            ) : !threads.data ? (
              <LoadingState label="Loading conversations…" />
            ) : list.length === 0 ? (
              <EmptyState
                icon={<MessageSquare size={24} />}
                title="No one to write to yet"
                body={
                  role === "patient"
                    ? "You can message a therapist once your first session with them is confirmed."
                    : "Patients appear here once you confirm a session with them."
                }
              />
            ) : (
              <ul>
                {list.map((t) => (
                  <li key={t.with.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(t.with.id);
                        setPane("thread");
                      }}
                      aria-current={t.with.id === activeId ? "true" : undefined}
                      className={cn(
                        "flex w-full items-start gap-3 border-b border-ink-100 p-4 text-left transition-colors",
                        t.with.id === activeId ? "bg-accent-soft/60" : "hover:bg-ink-50",
                      )}
                    >
                      <Avatar name={t.with.name} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-[0.8125rem] font-bold text-ink-900">{t.with.name}</span>
                          {t.lastMessage && <span className="shrink-0 text-[0.6875rem] font-semibold text-ink-500">{notificationAge(t.lastMessage.sentAt)}</span>}
                        </span>
                        <span className="mt-0.5 block truncate text-[0.6875rem] text-ink-500">{t.with.title}</span>
                        <span className="mt-1 flex items-center gap-2">
                          <span className={cn("line-clamp-1 flex-1 text-xs", t.unread ? "font-semibold text-ink-800" : "text-ink-500")}>
                            {t.lastMessage ? `${t.lastMessage.mine ? "You: " : ""}${t.lastMessage.preview}` : "No messages yet"}
                          </span>
                          {t.unread > 0 && (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[0.6875rem] font-bold text-white">
                              {t.unread}
                              <span className="sr-only"> unread</span>
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* -------------------------------- Thread ------------------------------- */}
        <section className={cn("flex min-w-0 flex-1 flex-col", pane === "list" && "hidden md:flex")}>
          {active ? (
            <Thread key={active.with.id} role={role} thread={active} onActivity={refreshList} onBack={() => setPane("list")} />
          ) : (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState icon={<MessageSquare size={24} />} title="Pick a conversation" body="Choose someone on the left to read and write." />
            </div>
          )}
        </section>
      </div>
    </>
  );
}

/* --------------------------------- Thread --------------------------------- */

function Thread({ role, thread, onActivity, onBack }: { role: Role; thread: MessageThread; onActivity: () => void; onBack: () => void }) {
  const practice = usePractice();
  const { toast } = useToast();
  const party = thread.with;
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [olderBefore, setOlderBefore] = useState<string | null>(null);
  const [theyReadAt, setTheyReadAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | undefined>();
  const [sending, setSending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = useRef<string | undefined>(undefined);

  /** Adds messages not already shown, in order, and remembers the newest. */
  const merge = useCallback((incoming: ChatMessage[], where: "end" | "start" = "end") => {
    setMessages((current) => {
      const seen = new Set((current ?? []).map((m) => m.id));
      const fresh = incoming.filter((m) => !seen.has(m.id));
      const next = where === "end" ? [...(current ?? []), ...fresh] : [...fresh, ...(current ?? [])];
      lastId.current = next.at(-1)?.id;
      return next;
    });
  }, []);

  useEffect(() => {
    if (!api) return;
    let current = true;
    api
      .messageThread(party.id)
      .then((res) => {
        if (!current) return;
        merge(res.messages);
        setOlderBefore(res.olderBefore);
        setTheyReadAt(res.theyReadAt);
        onActivity();
      })
      .catch((err) => {
        if (current && !redirectIfSessionEnded(err)) setError(apiErrorMessage(err));
      });
    return () => {
      current = false;
    };
  }, [party.id, merge, onActivity]);

  // New messages while the conversation is open.
  const loaded = messages !== null;
  useEffect(() => {
    const timer = window.setInterval(async () => {
      if (!api || document.visibilityState !== "visible" || !loaded) return;
      try {
        const res = await api.messageThread(party.id, lastId.current ? { after: lastId.current } : {});
        setTheyReadAt(res.theyReadAt);
        if (res.messages.length) {
          merge(res.messages);
          onActivity();
        }
      } catch (err) {
        redirectIfSessionEnded(err);
      }
    }, THREAD_POLL_MS);
    return () => window.clearInterval(timer);
  }, [party.id, loaded, merge, onActivity]);

  // Keep the newest in view.
  const count = messages?.length ?? 0;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [count]);

  const send = async () => {
    if (!api || sending) return;
    const parsed = sendMessageInputSchema.safeParse({ body: draft });
    if (!parsed.success) {
      setDraftError(parsed.error.issues[0]?.message);
      return;
    }
    setDraftError(undefined);
    setSending(true);
    try {
      const { message } = await api.sendMessage(party.id, parsed.data);
      merge([message]);
      setDraft("");
      onActivity();
    } catch (err) {
      if (redirectIfSessionEnded(err)) return;
      if (err instanceof ApiError && (err.code === "invalid_input" || err.code === "rate_limited")) setDraftError(err.message);
      else toast({ title: "That didn't send", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setSending(false);
    }
  };

  const loadOlder = async () => {
    if (!api || !olderBefore) return;
    setLoadingOlder(true);
    try {
      const res = await api.messageThread(party.id, { before: olderBefore });
      merge(res.messages, "start");
      setOlderBefore(res.olderBefore);
    } catch (err) {
      if (!redirectIfSessionEnded(err)) toast({ title: "Couldn't load older messages", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setLoadingOlder(false);
    }
  };

  const lastMine = [...(messages ?? [])].reverse().find((m) => m.mine);
  const seen = Boolean(lastMine && theyReadAt && Date.parse(theyReadAt) >= Date.parse(lastMine.sentAt));

  return (
    <>
      <header className="flex shrink-0 items-center gap-3 border-b border-ink-100 p-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to conversations"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-500 hover:bg-ink-100 md:hidden"
        >
          <ArrowLeft size={18} aria-hidden />
        </button>
        <Avatar name={party.name} size="md" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-sm font-bold">{party.name}</h2>
          <p className="truncate text-xs text-ink-500">{party.title}</p>
        </div>
      </header>

      <div role="log" aria-label={`Messages with ${party.name}`} className="scroll-slim flex-1 space-y-3 overflow-y-auto bg-ink-50/40 p-4 sm:p-6">
        <p className="mx-auto flex w-fit max-w-full items-center gap-1.5 rounded-full bg-white px-3 py-1 text-center text-[0.6875rem] font-semibold text-ink-500 shadow-sm">
          <Lock size={11} aria-hidden />
          {role === "patient" ? `Sealed when stored. Not for emergencies: call ${practice.phone}.` : "Sealed when stored, and kept with the patient's record."}
        </p>
        {olderBefore && (
          <div className="text-center">
            <Button variant="ghost" size="sm" disabled={loadingOlder} onClick={() => void loadOlder()}>
              {loadingOlder ? "Loading…" : "Show older messages"}
            </Button>
          </div>
        )}
        {error ? (
          <ErrorState message={error} onRetry={() => window.location.reload()} />
        ) : !messages ? (
          <LoadingState label="Loading messages…" />
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-500">No messages yet. Say hello.</p>
        ) : (
          messages.map((m, i) => {
            const day = relativeDay(new Date(m.sentAt));
            const newDay = i === 0 || relativeDay(new Date(messages[i - 1]!.sentAt)) !== day;
            return (
              <div key={m.id}>
                {newDay && (
                  <p className="py-2 text-center text-[0.6875rem] font-bold tracking-[0.08em] text-ink-500 uppercase">
                    {day === "Today" ? "Today" : formatDay(new Date(m.sentAt))}
                  </p>
                )}
                <div className={cn("flex gap-2.5", m.mine ? "justify-end" : "justify-start")}>
                  {!m.mine && <Avatar name={party.name} size="xs" className="mt-auto" />}
                  <div className="max-w-[80%] sm:max-w-[68%]">
                    <p
                      className={cn(
                        "rounded-2xl px-4 py-2.5 text-[0.875rem] leading-relaxed break-words whitespace-pre-line",
                        m.mine ? "rounded-br-md bg-accent text-white" : "rounded-bl-md border border-ink-100 bg-white text-ink-800",
                      )}
                    >
                      <span className="sr-only">{m.mine ? "You: " : `${party.name}: `}</span>
                      {m.body}
                    </p>
                    <p className={cn("mt-1 text-[0.6875rem] text-ink-500", m.mine && "text-right")}>
                      {formatTime(new Date(m.sentAt))}
                      {m === lastMine && seen && " · Seen"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form
        className="shrink-0 border-t border-ink-100 p-3 sm:p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <div className="flex items-end gap-2">
          <label htmlFor="message-draft" className="sr-only">
            Message {party.name}
          </label>
          <textarea
            id="message-draft"
            name="message"
            rows={1}
            maxLength={MESSAGE_MAX}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="Write a message…"
            aria-invalid={draftError ? true : undefined}
            aria-describedby={draftError ? "message-draft-error" : undefined}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-ink-200 bg-ink-50/70 px-4 py-2.5 text-sm text-ink-900 outline-none placeholder:text-ink-400 focus:border-accent-line focus:bg-white focus:ring-4 focus:ring-accent/10"
          />
          <Button type="submit" variant={role === "patient" ? "primary" : "magenta"} size="icon" pill className="h-11 w-11 shrink-0" aria-label="Send message" disabled={sending}>
            <Send size={17} aria-hidden />
          </Button>
        </div>
        {draftError ? (
          <p id="message-draft-error" role="alert" className="mt-2 text-xs font-semibold text-rose-600">
            {draftError}
          </p>
        ) : (
          <p className="mt-2 hidden text-[0.6875rem] text-ink-500 sm:block">Enter to send · Shift + Enter for a new line</p>
        )}
      </form>
    </>
  );
}
