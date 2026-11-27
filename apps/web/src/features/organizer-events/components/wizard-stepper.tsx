"use client";

import { Check, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WizardStep } from "../field-step-map";

export interface WizardStepperProps {
  current: WizardStep;
  /** Langkah yang memiliki galat validasi/`422`. */
  errorSteps?: ReadonlySet<WizardStep>;
  onSelect: (step: WizardStep) => void;
}

export const WIZARD_STEPS: Array<{ step: WizardStep; label: string }> = [
  { step: 1, label: "Informasi" },
  { step: 2, label: "Jadwal dan kuota" },
  { step: 3, label: "Form pendaftaran" },
  { step: 4, label: "Tinjau dan terbitkan" },
];

/**
 * Stepper P-13 (UIUX). Dapat digulir horizontal di 375 px; setiap langkah
 * adalah tombol agar dapat dituju langsung, dan langkah bergalat ditandai
 * ikon peringatan dengan teks pembaca layar.
 */
export function WizardStepper({
  current,
  errorSteps,
  onSelect,
}: WizardStepperProps) {
  return (
    <nav aria-label="Langkah acara">
      <ol className="flex gap-[var(--space-2)] overflow-x-auto pb-[var(--space-2)]">
        {WIZARD_STEPS.map(({ step, label }) => {
          const active = step === current;
          const done = step < current;
          const hasError = errorSteps?.has(step) ?? false;

          return (
            <li key={step} className="shrink-0">
              <button
                type="button"
                onClick={() => onSelect(step)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-[var(--space-2)] rounded-[var(--radius-lg)] border px-[var(--space-3)] py-[var(--space-2)] text-left transition-colors",
                  active
                    ? "border-primary bg-primary-soft text-primary-ink"
                    : "border-border bg-surface text-text-muted hover:bg-canvas",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-[var(--radius-full)] text-label font-bold",
                    active
                      ? "bg-primary text-on-primary"
                      : done
                        ? "bg-success-bg text-success-ink"
                        : "bg-canvas text-text-subtle",
                  )}
                >
                  {done ? <Check className="size-4" /> : step}
                </span>
                <span className="flex flex-col">
                  <span className="text-micro font-medium">Langkah {step}</span>
                  <span className="whitespace-nowrap text-small font-semibold">
                    {label}
                  </span>
                </span>
                {hasError ? (
                  <>
                    <CircleAlert
                      aria-hidden="true"
                      className="size-4 shrink-0 text-danger-ink"
                    />
                    <span className="sr-only">memiliki kesalahan</span>
                  </>
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
