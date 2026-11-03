"use client";

import {
  createContext,
  useCallback,
  useContext,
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

  const toast = useCallback(
    ({ title, body, tone = "success" }: { title: string; body?: string; tone?: ToastTone }) => {
      const id = ++seq.current;
      setToasts((t) => [...t, { id, title, body, tone }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed top-4 right-4 z-[200] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex animate-[var(--animate-slide-left)] items-start gap-3 rounded-2xl border border-ink-100 bg-white p-3.5 shadow-[var(--shadow-lift)]"
          >
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                TONE_STYLE[t.tone].accent,
              )}
            >
              {TONE_STYLE[t.tone].icon}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm font-bold text-ink-900">{t.title}</p>
              {t.body && (
                <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{t.body}</p>
              )}
            </div>
            <button
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded-lg p-1 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
