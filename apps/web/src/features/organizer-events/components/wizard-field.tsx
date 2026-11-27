"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Kelas input P-13; token warna dipakai agar tidak ada nilai warna mentah. */
export const WIZARD_INPUT_CLASS =
  "h-11 w-full rounded-[var(--radius-lg)] border border-border-strong bg-surface px-[var(--space-3)] text-body text-text placeholder:text-text-subtle focus:border-primary focus:ring-2 focus:ring-primary focus:outline-none disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle aria-invalid:border-danger-border aria-invalid:focus:border-danger aria-invalid:focus:ring-danger-border";

export const WIZARD_TEXTAREA_CLASS =
  "w-full rounded-[var(--radius-lg)] border border-border-strong bg-surface p-[var(--space-3)] text-body text-text placeholder:text-text-subtle focus:border-primary focus:ring-2 focus:ring-primary focus:outline-none disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle aria-invalid:border-danger-border aria-invalid:focus:border-danger aria-invalid:focus:ring-danger-border";

export interface WizardFieldProps {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  /** Teks penghitung di kanan label, misalnya `120/255`. */
  counter?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Pembungkus label + kontrol + petunjuk/galat P-13. `aria-describedby`
 * dipasang pemanggil pada kontrolnya memakai id `…-hint` dan `…-error`.
 */
export function WizardField({
  id,
  label,
  required = false,
  hint,
  error,
  counter,
  children,
  className,
}: WizardFieldProps) {
  return (
    <div className={cn("flex flex-col gap-[var(--space-1)]", className)}>
      <div className="flex items-baseline justify-between gap-[var(--space-2)]">
        <label htmlFor={id} className="text-label font-semibold text-text">
          {label}
          {required ? (
            <>
              <span aria-hidden="true" className="text-danger-ink">
                {" "}
                *
              </span>
              <span className="sr-only"> (wajib)</span>
            </>
          ) : null}
        </label>
        {counter ? (
          <span className="text-micro text-text-subtle">{counter}</span>
        ) : null}
      </div>

      {children}

      {hint && !error ? (
        <p id={`${id}-hint`} className="text-small text-text-subtle">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-small text-danger-ink"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** `aria-describedby` yang hanya memuat id yang benar-benar dirender. */
export function describedBy(
  id: string,
  options: { hint?: string; error?: string },
): string | undefined {
  const ids = [
    options.hint && !options.error ? `${id}-hint` : null,
    options.error ? `${id}-error` : null,
  ].filter((value): value is string => value !== null);

  return ids.length > 0 ? ids.join(" ") : undefined;
}
