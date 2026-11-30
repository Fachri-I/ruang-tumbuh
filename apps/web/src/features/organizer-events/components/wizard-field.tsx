"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Kelas input P-13; token warna dipakai agar tidak ada nilai warna mentah. */
export const WIZARD_INPUT_CLASS =
  "w-full min-h-[44px] rounded-lg bg-surface-container-low px-[var(--space-4)] font-body text-body text-on-surface placeholder:text-text-subtle focus:bg-surface focus:outline-none transition-colors disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle";

export const WIZARD_INPUT_WITH_ICON_CLASS =
  "w-full min-h-[44px] rounded-lg bg-surface-container-low pl-10 pr-[var(--space-4)] font-body text-body text-on-surface placeholder:text-text-subtle focus:bg-surface focus:outline-none transition-colors disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle";

export const WIZARD_SELECT_CLASS =
  "w-full min-h-[44px] rounded-lg bg-surface-container-low px-[var(--space-4)] pr-10 font-body text-body text-on-surface appearance-none focus:bg-surface focus:outline-none transition-colors cursor-pointer disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle";

export const WIZARD_TEXTAREA_CLASS =
  "w-full min-h-[120px] rounded-lg bg-surface-container-low p-[var(--space-4)] font-body text-body text-on-surface placeholder:text-text-subtle focus:bg-surface focus:outline-none transition-colors resize-y disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle";

export const WIZARD_NUMBER_INPUT_CLASS =
  "w-full min-h-[44px] rounded-lg bg-surface-container-low pl-10 pr-16 font-body text-body text-on-surface placeholder:text-text-subtle focus:bg-surface focus:outline-none transition-colors disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle";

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
 * Design-stitch: label menggunakan font-h4 text-h4, required marker inline.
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
    <div className={cn("flex flex-col gap-[var(--space-2)]", className)}>
      <div className="flex items-center justify-between gap-[var(--space-2)]">
        <label htmlFor={id} className="font-h4 text-h4 text-on-surface font-semibold flex items-center gap-1">
          {label}
          {required && (
            <span aria-hidden="true" className="text-danger">*</span>
          )}
        </label>
        {counter && (
          <span className="font-micro text-micro text-text-subtle">{counter}</span>
        )}
      </div>

      {children}

      {hint && !error ? (
        <p id={`${id}-hint`} className="font-micro text-micro text-text-subtle">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="font-small text-small text-danger font-semibold flex items-center gap-1"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[16px]">info</span>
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