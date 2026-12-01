"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Kelas input P-13; border tegas dan jelas agar terlihat nyaman oleh mata. */
export const WIZARD_INPUT_CLASS =
  "w-full min-h-[44px] rounded-lg bg-white border border-[#CBD5E1] px-[var(--space-4)] font-body text-body text-on-surface placeholder:text-text-subtle focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition-all disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle shadow-xs";

export const WIZARD_INPUT_WITH_ICON_CLASS =
  "w-full min-h-[44px] rounded-lg bg-white border border-[#CBD5E1] pl-10 pr-[var(--space-4)] font-body text-body text-on-surface placeholder:text-text-subtle focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition-all disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle shadow-xs";

export const WIZARD_SELECT_CLASS =
  "w-full min-h-[44px] rounded-lg bg-white border border-[#CBD5E1] px-[var(--space-4)] pr-10 font-body text-body text-on-surface appearance-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition-all cursor-pointer disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle shadow-xs";

export const WIZARD_TEXTAREA_CLASS =
  "w-full min-h-[120px] rounded-lg bg-white border border-[#CBD5E1] p-[var(--space-4)] font-body text-body text-on-surface placeholder:text-text-subtle focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition-all resize-y disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle shadow-xs";

export const WIZARD_NUMBER_INPUT_CLASS =
  "w-full min-h-[44px] rounded-lg bg-white border border-[#CBD5E1] pl-10 pr-16 font-body text-body text-on-surface placeholder:text-text-subtle focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition-all disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle shadow-xs";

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