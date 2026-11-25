"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "../lib/utils";

/** Open dialogs, newest last: only the top one answers Escape and holds focus. */
const openStack: string[] = [];

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const DISCARD = "Close without saving? What you've written here will be lost.";

/** For a dialog's own Cancel or Close button when it holds unsaved work: true to go ahead. */
export const confirmDiscard = () => window.confirm(DISCARD);

/**
 * A dialog. Labelled by its title (and described by its subtitle); focus moves
 * into it when it opens, stays inside while it's open, and goes back to what
 * opened it when it closes (WCAG 2.4.3). Escape closes the top dialog only.
 *
 * `dirty`: the dialog holds unsaved work (a note being written, a program
 * being built). A click on the backdrop then does nothing, and Escape or the
 * close button ask before throwing the work away.
 */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "md",
  dirty = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  dirty?: boolean;
}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  // The latest props, for listeners set up once per opening.
  const latest = useRef({ onClose, dirty });
  latest.current = { onClose, dirty };

  const requestClose = () => {
    if (latest.current.dirty && !confirmDiscard()) return;
    latest.current.onClose();
  };

  useEffect(() => {
    if (!open) return;
    openStack.push(id);
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Focus the dialog itself: a screen reader announces its title, Tab reaches its first control,
    // and no phone keyboard pops up over it. (Unless something inside already took focus.)
    const frame = requestAnimationFrame(() => {
      const el = panel.current;
      if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    });

    const onKey = (e: KeyboardEvent) => {
      if (openStack[openStack.length - 1] !== id) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        requestClose();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((f) => f.offsetParent !== null || f === document.activeElement);
      if (items.length === 0) {
        e.preventDefault();
        panel.current.focus();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const inside = panel.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      openStack.splice(openStack.indexOf(id), 1);
      document.body.style.overflow = openStack.length ? "hidden" : prevOverflow;
      // Back to whatever opened it, if it's still on the page.
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
    // Set up once per opening; onClose and dirty are read through `latest`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);

  if (!open) return null;
  if (typeof document === "undefined") return null;

  const widths = {
    sm: "max-w-sm",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
  };
  const titleId = `${id}-title`;
  const subtitleId = `${id}-subtitle`;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div
        aria-hidden
        onClick={() => {
          // A stray click outside never throws away unsaved work.
          if (!latest.current.dirty) latest.current.onClose();
        }}
        className="absolute inset-0 animate-[var(--animate-fade-in)] bg-ink-900/45 backdrop-blur-[3px]"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={subtitle ? subtitleId : undefined}
        tabIndex={-1}
        className={cn(
          "relative flex max-h-[92vh] w-full animate-[var(--animate-scale-in)] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl outline-none sm:rounded-3xl",
          widths[size],
        )}
      >
        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-6 py-5">
            <div className="min-w-0">
              {title && (
                <h3 id={titleId} className="text-lg font-bold">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p id={subtitleId} className="mt-1 text-sm text-ink-500">
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              data-modal-close
              onClick={requestClose}
              aria-label="Close dialog"
              className="-mt-1 -mr-2 shrink-0 rounded-xl p-2 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-800"
            >
              <X size={19} aria-hidden />
            </button>
          </div>
        )}
        <div className="scroll-slim min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-ink-100 bg-ink-50/60 px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
