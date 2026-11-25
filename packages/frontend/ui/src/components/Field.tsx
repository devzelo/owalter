"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { ChevronDown, Eye, EyeOff, Check } from "lucide-react";
import { cn } from "../lib/utils";

/* ------------------------------------------------------------------
   The app's signature field: near-white fill, soft coral hairline,
   leading glyph, generous 56px target. Used verbatim on auth screens
   and in a lighter form inside the portals.
   ------------------------------------------------------------------ */

const SHELL =
  "group relative flex items-center gap-3 rounded-2xl border bg-ink-50/70 px-4 transition-all duration-200";
const SHELL_IDLE = "border-ink-200";
const SHELL_FOCUS =
  "focus-within:border-accent-line focus-within:bg-white focus-within:ring-4 focus-within:ring-accent/10";
const SHELL_ERROR = "border-rose-300 bg-rose-50/50";

export function Field({
  icon,
  label,
  hint,
  error,
  success,
  className,
  children,
  htmlFor,
}: {
  icon?: ReactNode;
  label?: string;
  hint?: string;
  error?: string;
  success?: string;
  className?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  // Full width unless the caller gives a width: `cn` joins classes without merging them, so
  // "w-full w-36" would leave the order of the stylesheet to decide (QA V1).
  const sized = /(^|\s)w-/.test(className ?? "");
  return (
    <div className={cn(!sized && "w-full", className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="mb-1.5 block text-[0.8125rem] font-semibold text-ink-700"
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          SHELL,
          "h-14",
          error ? SHELL_ERROR : SHELL_IDLE,
          !error && SHELL_FOCUS,
        )}
      >
        {icon && (
          <span
            className={cn(
              "shrink-0 transition-colors",
              error
                ? "text-rose-500"
                : "text-ink-800 group-focus-within:text-accent",
            )}
          >
            {icon}
          </span>
        )}
        {children}
      </div>
      {(error || hint || success) && (
        <p
          className={cn(
            "mt-1.5 flex items-center gap-1.5 text-xs",
            error ? "text-rose-600" : success ? "text-mint-600" : "text-ink-500",
          )}
        >
          {success && !error && <Check size={13} />}
          {error ?? success ?? hint}
        </p>
      )}
    </div>
  );
}

export function TextInput({
  icon,
  label,
  hint,
  error,
  success,
  wrapClassName,
  className,
  ...props
}: {
  icon?: ReactNode;
  label?: string;
  hint?: string;
  error?: string;
  success?: string;
  wrapClassName?: string;
} & ComponentProps<"input">) {
  const generated = useId();
  const id = props.id ?? generated;
  return (
    <Field
      icon={icon}
      label={label}
      hint={hint}
      error={error}
      success={success}
      className={wrapClassName}
      htmlFor={id}
    >
      <input
        id={id}
        className={cn(
          "h-full w-full bg-transparent text-[0.9375rem] font-medium text-ink-900 outline-none placeholder:font-medium placeholder:text-ink-400",
          className,
        )}
        {...props}
      />
    </Field>
  );
}

export function PasswordInput({
  icon,
  label,
  hint,
  error,
  wrapClassName,
  ...props
}: {
  icon?: ReactNode;
  label?: string;
  /** Persistent help under the field; hidden while an error is showing. */
  hint?: string;
  error?: string;
  wrapClassName?: string;
} & ComponentProps<"input">) {
  const [shown, setShown] = useState(false);
  const generated = useId();
  const id = props.id ?? generated;
  return (
    <Field
      icon={icon}
      label={label}
      hint={hint}
      error={error}
      className={wrapClassName}
      htmlFor={id}
    >
      <input
        id={id}
        type={shown ? "text" : "password"}
        className="h-full w-full bg-transparent text-[0.9375rem] font-medium text-ink-900 outline-none placeholder:font-medium placeholder:text-ink-400"
        {...props}
      />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        className="-mr-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-800 transition-colors hover:text-accent"
      >
        {shown ? <Eye size={19} /> : <EyeOff size={19} />}
      </button>
    </Field>
  );
}

export function SelectInput({
  icon,
  label,
  hint,
  error,
  wrapClassName,
  className,
  children,
  ...props
}: {
  icon?: ReactNode;
  label?: string;
  hint?: string;
  error?: string;
  wrapClassName?: string;
} & ComponentProps<"select">) {
  const generated = useId();
  const id = props.id ?? generated;
  return (
    <Field
      icon={icon}
      label={label}
      hint={hint}
      error={error}
      className={wrapClassName}
      htmlFor={id}
    >
      <select
        id={id}
        {...props}
        // Merged, not replaced: a caller's colour must not bring back the native arrow.
        className={cn("h-full w-full appearance-none bg-transparent text-[0.9375rem] font-medium text-ink-900 outline-none", className)}
      >
        {children}
      </select>
      <ChevronDown size={20} className="pointer-events-none shrink-0 text-ink-500" />
    </Field>
  );
}

export function TextArea({
  label,
  hint,
  error,
  className,
  ...props
}: {
  label?: string;
  hint?: string;
  error?: string;
} & ComponentProps<"textarea">) {
  const generated = useId();
  const id = props.id ?? generated;
  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-[0.8125rem] font-semibold text-ink-700"
        >
          {label}
        </label>
      )}
      <textarea
        id={id}
        className={cn(
          "w-full rounded-2xl border border-ink-200 bg-ink-50/70 px-4 py-3.5 text-[0.9375rem] font-medium text-ink-900 outline-none transition-all placeholder:text-ink-400 focus:border-accent-line focus:bg-white focus:ring-4 focus:ring-accent/10",
          error && "border-rose-300 bg-rose-50/50",
          className,
        )}
        {...props}
      />
      {(error || hint) && (
        <p className={cn("mt-1.5 text-xs", error ? "text-rose-600" : "text-ink-500")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function Checkbox({
  label,
  checked,
  defaultChecked,
  onChange,
  className,
}: {
  label: ReactNode;
  /** Controlled state. Use it whenever the value lives in a parent's state. */
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  className?: string;
}) {
  const [inner, setInner] = useState(!!defaultChecked);
  const on = checked ?? inner;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={() => {
        if (checked === undefined) setInner(!on);
        onChange?.(!on);
      }}
      className={cn(
        "group inline-flex items-center gap-2.5 text-left pointer-coarse:min-h-11",
        className,
      )}
    >
      <span
        className={cn(
          "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[6px] border-2 transition-all duration-150",
          on
            ? "border-accent bg-accent text-white"
            : "border-ink-400 bg-white group-hover:border-accent-line",
        )}
      >
        {on && <Check size={12} strokeWidth={3.5} />}
      </span>
      <span className="text-[0.8125rem] font-medium text-ink-600">{label}</span>
    </button>
  );
}

export function Toggle({
  checked,
  defaultOn,
  onChange,
  label,
  ariaLabel,
  description,
}: {
  /** Controlled state. Use it whenever the value lives in a parent's state. */
  checked?: boolean;
  defaultOn?: boolean;
  onChange?: (v: boolean) => void;
  label?: string;
  /** Names a toggle that has no visible label. */
  ariaLabel?: string;
  description?: string;
}) {
  const [inner, setInner] = useState(!!defaultOn);
  const on = checked ?? inner;
  const toggle = () => {
    if (checked === undefined) setInner(!on);
    onChange?.(!on);
  };

  const control = (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label ?? ariaLabel ?? "Toggle"}
      onClick={toggle}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500",
        // Off has a visible outline (3:1 against white), not just a pale track.
        on ? "bg-accent" : "bg-ink-200 ring-1 ring-ink-400 ring-inset",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[var(--ease-out-soft)]",
          on ? "translate-x-[22px]" : "translate-x-0.5",
        )}
      />
    </button>
  );

  if (!label) return control;

  return (
    <div className="flex items-start justify-between gap-6 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink-800">{label}</p>
        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{description}</p>
        )}
      </div>
      {control}
    </div>
  );
}
