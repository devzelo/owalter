"use client";

import { useEffect, useRef, useState } from "react";
import {
  Send,
  Paperclip,
  Smile,
  Phone,
  Video,
  MoreVertical,
  ArrowLeft,
  FileText,
  Film,
  ImageIcon,
  Download,
  Search,
  CheckCheck,
  Info,
} from "lucide-react";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Badge } from "@owalter/ui/components/Badge";
import { Button, IconButton } from "@owalter/ui/components/Button";
import { SearchInput, EmptyState, Dropdown, MenuItem, MenuDivider } from "@owalter/ui/components/Bits";
import { useToast } from "@owalter/ui/components/Toast";
import type { Conversation } from "@/lib/data/clinical";
import { cn } from "@owalter/ui/lib/utils";

const ATTACH_ICON = { pdf: FileText, image: ImageIcon, video: Film };

type Msg = Conversation["messages"][number];

export function Chat({
  conversations,
  accent = "flame",
  videoHref,
}: {
  conversations: Conversation[];
  accent?: "flame" | "magenta";
  videoHref: string;
}) {
  const { toast } = useToast();
  const [activeId, setActiveId] = useState(conversations[0].id);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [extra, setExtra] = useState<Record<string, Msg[]>>({});
  const [typing, setTyping] = useState(false);
  const [mobilePane, setMobilePane] = useState<"list" | "thread">("list");
  const endRef = useRef<HTMLDivElement>(null);

  const active = conversations.find((c) => c.id === activeId)!;
  const messages = [...active.messages, ...(extra[activeId] ?? [])];

  const filtered = conversations.filter(
    (c) =>
      !query.trim() ||
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.lastMessage.toLowerCase().includes(query.toLowerCase()),
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, typing, activeId]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    setExtra((e) => ({
      ...e,
      [activeId]: [...(e[activeId] ?? []), { from: "me", text, time: "Just now" }],
    }));

    // Simulated reply so the typing indicator has something to resolve into.
    setTimeout(() => setTyping(true), 500);
    setTimeout(() => {
      setTyping(false);
      setExtra((e) => ({
        ...e,
        [activeId]: [
          ...(e[activeId] ?? []),
          {
            from: "them",
            text: "Thanks — noted. I'll take a proper look before our next session and come back to you.",
            time: "Just now",
          },
        ],
      }));
    }, 2600);
  };

  const accentBg = accent === "flame" ? "bg-accent" : "bg-magenta-500";

  return (
    <div className="flex h-[calc(100dvh-10.5rem)] min-h-[34rem] overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-[var(--shadow-soft)]">
      {/* ------------------------------ Thread list ----------------------------- */}
      <aside
        className={cn(
          "flex w-full shrink-0 flex-col border-r border-ink-100 md:flex md:w-[19rem] lg:w-[21rem]",
          mobilePane === "thread" && "hidden md:flex",
        )}
      >
        <div className="shrink-0 border-b border-ink-100 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold">Messages</h2>
            <Badge tone={accent === "flame" ? "flame" : "magenta"}>
              {conversations.reduce((a, c) => a + c.unread, 0)} unread
            </Badge>
          </div>
          <SearchInput
            placeholder="Search conversations…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            wrapClassName="h-10"
          />
        </div>

        <div className="scroll-slim flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <EmptyState icon={<Search size={22} />} title="No conversations found" />
          ) : (
            filtered.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setActiveId(c.id);
                  setMobilePane("thread");
                }}
                className={cn(
                  "flex w-full items-start gap-3 border-b border-ink-100 p-4 text-left transition-colors",
                  c.id === activeId ? "bg-accent-soft/60" : "hover:bg-ink-50",
                )}
              >
                <Avatar
                  name={c.name}
                  size="md"
                  status={c.online ? "online" : "offline"}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-[0.8125rem] font-bold text-ink-900">
                      {c.name}
                    </p>
                    <span className="shrink-0 text-[0.6875rem] font-semibold text-ink-400">
                      {c.time}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[0.6875rem] text-ink-400">{c.role}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <p className="line-clamp-1 flex-1 text-xs text-ink-500">
                      {c.lastMessage}
                    </p>
                    {c.unread > 0 && (
                      <span
                        className={cn(
                          "flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[0.6875rem] font-bold text-white",
                          accentBg,
                        )}
                      >
                        {c.unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* -------------------------------- Thread ------------------------------- */}
      <section
        className={cn(
          "flex min-w-0 flex-1 flex-col",
          mobilePane === "list" && "hidden md:flex",
        )}
      >
        {/* Header */}
        <header className="flex shrink-0 items-center gap-3 border-b border-ink-100 p-4">
          <button
            onClick={() => setMobilePane("list")}
            aria-label="Back to conversations"
            className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100 md:hidden"
          >
            <ArrowLeft size={18} />
          </button>
          <Avatar name={active.name} size="md" status={active.online ? "online" : "offline"} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{active.name}</p>
            <p className="truncate text-xs text-ink-500">
              {active.online ? (
                <span className="text-mint-600">Online now</span>
              ) : (
                active.role
              )}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <IconButton
              label="Voice call"
              onClick={() => toast({ title: "Calling…", body: "Voice calls are UI-only in this demo.", tone: "info" })}
            >
              <Phone size={17} />
            </IconButton>
            <IconButton label="Video call" onClick={() => toast({ title: "Opening video room", tone: "info" })}>
              <Video size={17} />
            </IconButton>
            <Dropdown
              trigger={
                <button
                  aria-label="Conversation options"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-500 hover:bg-ink-100"
                >
                  <MoreVertical size={17} />
                </button>
              }
            >
              {(close) => (
                <>
                  <MenuItem icon={<Info size={15} />} onClick={close}>
                    View profile
                  </MenuItem>
                  <MenuItem icon={<Video size={15} />} href={videoHref} onClick={close}>
                    Start video consultation
                  </MenuItem>
                  <MenuItem icon={<Download size={15} />} onClick={close}>
                    Export transcript
                  </MenuItem>
                  <MenuDivider />
                  <MenuItem tone="danger" onClick={close}>
                    Report a problem
                  </MenuItem>
                </>
              )}
            </Dropdown>
          </div>
        </header>

        {/* Messages */}
        <div className="scroll-slim flex-1 space-y-4 overflow-y-auto bg-ink-50/40 p-4 sm:p-6">
          <div className="flex justify-center">
            <span className="rounded-full bg-white px-3 py-1 text-[0.6875rem] font-bold text-ink-400 shadow-sm">
              Messages are encrypted and part of your clinical record
            </span>
          </div>

          {messages.map((m, i) => {
            const mine = m.from === "me";
            return (
              <div
                key={i}
                className={cn(
                  "flex animate-[var(--animate-scale-in)] gap-2.5",
                  mine ? "justify-end" : "justify-start",
                )}
              >
                {!mine && <Avatar name={active.name} size="xs" className="mt-auto" />}
                <div className={cn("max-w-[80%] sm:max-w-[68%]", mine && "items-end")}>
                  <div
                    className={cn(
                      "rounded-2xl px-4 py-2.5 text-[0.875rem] leading-relaxed",
                      mine
                        ? `${accentBg} rounded-br-md text-white`
                        : "rounded-bl-md border border-ink-100 bg-white text-ink-700",
                    )}
                  >
                    {m.text}
                  </div>

                  {m.attachment && (
                    <div
                      className={cn(
                        "mt-1.5 flex items-center gap-3 rounded-2xl border p-3",
                        mine
                          ? "border-accent-line bg-accent-soft"
                          : "border-ink-100 bg-white",
                      )}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
                        {(() => {
                          const Icon = ATTACH_ICON[m.attachment.kind];
                          return <Icon size={17} />;
                        })()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-ink-800">
                          {m.attachment.name}
                        </p>
                        <p className="text-[0.6875rem] text-ink-400">{m.attachment.size}</p>
                      </div>
                      <button
                        aria-label="Download attachment"
                        onClick={() => toast({ title: "Download started", body: m.attachment!.name, tone: "info" })}
                        className="shrink-0 rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
                      >
                        <Download size={15} />
                      </button>
                    </div>
                  )}

                  <p
                    className={cn(
                      "mt-1 flex items-center gap-1 text-[0.6875rem] text-ink-400",
                      mine && "justify-end",
                    )}
                  >
                    {m.time}
                    {mine && <CheckCheck size={12} className="text-blue-500" />}
                  </p>
                </div>
              </div>
            );
          })}

          {typing && (
            <div className="flex gap-2.5">
              <Avatar name={active.name} size="xs" className="mt-auto" />
              <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-ink-100 bg-white px-4 py-3.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-1.5 w-1.5 animate-[var(--animate-typing)] rounded-full bg-ink-400"
                    style={{ animationDelay: `${i * 0.16}s` }}
                  />
                ))}
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Composer */}
        <div className="shrink-0 border-t border-ink-100 p-3 sm:p-4">
          <div className="flex items-end gap-2">
            <IconButton
              label="Attach a file"
              onClick={() =>
                toast({
                  title: "Attachments are UI-only",
                  body: "No file picker in this frontend demo.",
                  tone: "info",
                })
              }
              className="shrink-0"
            >
              <Paperclip size={18} />
            </IconButton>
            <div className="flex min-h-11 flex-1 items-center gap-2 rounded-2xl border border-ink-200 bg-ink-50/70 px-4 transition-all focus-within:border-accent-line focus-within:bg-white focus-within:ring-4 focus-within:ring-accent/10">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Write a message…"
                className="h-11 w-full bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400"
              />
              <button
                aria-label="Add emoji"
                className="shrink-0 text-ink-400 transition-colors hover:text-accent"
              >
                <Smile size={18} />
              </button>
            </div>
            <Button
              onClick={send}
              variant={accent === "flame" ? "primary" : "magenta"}
              size="icon"
              className="h-11 w-11 shrink-0"
              aria-label="Send message"
            >
              <Send size={17} />
            </Button>
          </div>
          <p className="mt-2 hidden text-[0.6875rem] text-ink-400 sm:block">
            Press <kbd className="rounded border border-ink-200 px-1">Enter</kbd> to send ·{" "}
            <kbd className="rounded border border-ink-200 px-1">Shift</kbd> +{" "}
            <kbd className="rounded border border-ink-200 px-1">Enter</kbd> for a new line
          </p>
        </div>
      </section>
    </div>
  );
}
