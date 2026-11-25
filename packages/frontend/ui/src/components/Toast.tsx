"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from "lucide-react";
import { cn } from "../lib/utils";

type ToastTone = "success" | "info" | "warning" | "error";
type Toast = { id: number; title: string; body?: string; tone: ToastTone };

const ToastCtx = createContext<{
  toast: (t: { title: string; body?: string; tone?: ToastTone }) => void;
}>({ toast: () => {} });

export const useToast = () => useContext(ToastCtx);

const TONE_STYLE: Record<ToastTone, { icon: ReactNode; accent: string }> = {
  success: {
    icon: <CheckCircle2 size={18} />,
    accent: "bg-mint-50 text-mint-600",
  },
  info: { icon: <Info size={18} />, accent: "bg-blue-50 text-blue-600" },
  warning: {
    icon: <AlertTriangle size={18} />,
    accent: "bg-amber-50 text-amber-600",
  },
  error: { icon: <XCircle size={18} />, accent: "bg-rose-50 text-rose-600" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback(({ title, body, tone = "success" }: { title: string; body?: string; tone?: ToastTone }) => {
    const id = ++seq.current;
    setToasts((t) => [...t, { id, title, body, tone }]);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed top-4 right-4 z-[200] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Warnings and errors stay longer: they usually need reading, and acting on. */
const SHOWN_FOR: Record<ToastTone, number> = { success: 4200, info: 4200, warning: 8000, error: 8000 };

/**
 * One notification. Screen readers announce it as it appears: politely, or at
 * once for a warning or error. Hovering or focusing it pauses its timer, so
 * nobody loses a message they're still reading (WCAG 2.2.1).
 */
function ToastItem({ toast: t, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => onDismiss(t.id), SHOWN_FOR[t.tone]);
    return () => clearTimeout(timer);
  }, [paused, onDismiss, t.id, t.tone]);
  const urgent = t.tone === "warning" || t.tone === "error";

  return (
    <div
      role={urgent ? "alert" : "status"}
      aria-atomic="true"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto flex animate-[var(--animate-slide-left)] items-start gap-3 rounded-2xl border border-ink-100 bg-white p-3.5 shadow-[var(--shadow-lift)]"
    >
      <span aria-hidden className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", TONE_STYLE[t.tone].accent)}>
        {TONE_STYLE[t.tone].icon}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm font-bold text-ink-900">{t.title}</p>
        {t.body && <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{t.body}</p>}
      </div>
      <button
        onClick={() => onDismiss(t.id)}
        aria-label="Dismiss notification"
        className="shrink-0 rounded-lg p-1 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
      >
        <X size={15} aria-hidden />
      </button>
    </div>
  );
}
