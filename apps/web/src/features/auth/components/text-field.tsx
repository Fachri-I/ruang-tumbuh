"use client";

import { TriangleExclamationPoint } from "lucide-react";
import type { InputHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/utils";

export interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id"
> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** Diteruskan dari `register()` React Hook Form. */
  ref?: Ref<HTMLInputElement>;
}

/**
 * Input teks UIUX 4: label selalu terlihat, hint di bawah, galat dengan
 * `aria-invalid` dan `aria-describedby`. Tinggi 44 px.
 */
export function TextField({
  id,
  label,
  hint,
  error,
  className,
  ref,
  ...props
}: TextFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-[var(--space-1)]">
      <label htmlFor={id} className="text-label font-semibold text-text">
        {label}
      </label>
      <input
        {...props}
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-11 w-full rounded-[var(--radius-lg)] border bg-surface px-[var(--space-3)] text-body text-text placeholder:text-text-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary",
          error ? "border-danger-ink" : "border-border-strong",
          className,
        )}
      />
      {hint ? (
        <p id={hintId} className="text-small text-text-subtle">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          className="flex items-center gap-[var(--space-1)] text-small text-danger-ink"
        >
          <TriangleExclamationPoint
            aria-hidden="true"
            className="size-4 shrink-0"
          />
          {error}
        </p>
      ) : null}
    </div>
  );
}
