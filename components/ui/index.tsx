"use client";

import Link from "next/link";
import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
} from "react";

/* Shared controls. Change the look of every page from here. */

type Tone = "primary" | "secondary" | "danger" | "plain";
const TONES: Record<Tone, string> = {
  primary: "px-4 bg-brand text-on-brand hover:bg-brand-dark",
  secondary: "px-4 border border-line bg-surface text-ink hover:border-brand",
  danger: "px-4 border border-danger bg-surface text-danger hover:bg-danger-soft",
  plain: "text-brand underline-offset-4 hover:underline",
};
const buttonClass = (tone: Tone, className = "") =>
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg py-2 text-center font-medium disabled:opacity-50 ${TONES[tone]} ${className}`;

export function Button({
  tone = "primary",
  className,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      type={type}
      // Keeps focus in the field being typed in until the tap is finished. Otherwise a field error
      // appearing on blur moves the page and the tap misses the button.
      onMouseDown={(e) => e.preventDefault()}
      className={buttonClass(tone, className)}
      {...rest}
    />
  );
}

export function ButtonLink({
  tone = "primary",
  className,
  href,
  children,
}: {
  tone?: Tone;
  className?: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(tone, className)}>
      {children}
    </Link>
  );
}

/** A square button with only an icon. `label` is read out by screen readers. */
export function IconButton({
  label,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink hover:bg-brand-soft disabled:opacity-30 ${className}`}
      {...rest}
    />
  );
}

/* ---------- Form fields ---------- */

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
}

const inputClass = (error?: string) =>
  `block min-h-11 w-full rounded-lg border bg-surface px-3 py-2 text-ink placeholder:text-muted/70 ${
    error ? "border-danger" : "border-line"
  }`;

export function FieldError({ id, children }: { id?: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-sm font-medium text-danger">
      {children}
    </p>
  );
}

function FieldFrame({ id, label, hint, error, optional, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

function describedBy(id: string, hint: ReactNode, error?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

export function TextField({
  label, hint, error, optional, id, className, ...rest
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldFrame id={fieldId} {...{ label, hint, error, optional }}>
      <input
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, hint, error)}
        className={`${inputClass(error)} ${className ?? ""}`}
        {...rest}
      />
    </FieldFrame>
  );
}

export function TextArea({
  label, hint, error, optional, id, rows = 3, ...rest
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldFrame id={fieldId} {...{ label, hint, error, optional }}>
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, hint, error)}
        className={inputClass(error)}
        {...rest}
      />
    </FieldFrame>
  );
}

export function SelectField({
  label, hint, error, optional, id, children, ...rest
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldFrame id={fieldId} {...{ label, hint, error, optional }}>
      <select
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, hint, error)}
        className={inputClass(error)}
        {...rest}
      >
        {children}
      </select>
    </FieldFrame>
  );
}

/** An on/off switch that acts straight away. */
export function Toggle({
  checked,
  onChange,
  label,
  showLabel = true,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  showLabel?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 items-center gap-2 text-left disabled:opacity-50"
    >
      <span
        className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 ${checked ? "bg-brand" : "bg-muted/50"}`}
      >
        <span className={`size-5 rounded-full bg-surface ${checked ? "translate-x-5" : ""}`} />
      </span>
      {showLabel && <span>{label}</span>}
    </button>
  );
}

/* ---------- Layout bits ---------- */

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-surface p-4 ${className}`}>{children}</div>;
}

export function Notice({
  tone = "info",
  children,
  className = "",
}: {
  tone?: "info" | "warning" | "error";
  children: ReactNode;
  className?: string;
}) {
  const look = {
    info: "bg-brand-soft text-brand-dark",
    warning: "bg-notice-soft text-notice",
    error: "bg-danger-soft text-danger",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg px-4 py-3 ${look} ${className}`}>
      {children}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      {children}
    </div>
  );
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">{children}</h1>
      {action}
    </div>
  );
}

export function Loading() {
  return (
    <p role="status" className="px-4 py-12 text-center text-muted">
      Loading…
    </p>
  );
}
