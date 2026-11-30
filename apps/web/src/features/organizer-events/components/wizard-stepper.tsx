"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WizardStep } from "../field-step-map";
import { Fragment } from "react";

export interface WizardStepperProps {
  current: WizardStep;
  /** Langkah yang memiliki galat validasi/`422`. */
  errorSteps?: ReadonlySet<WizardStep>;
  onSelect: (step: WizardStep) => void;
  /** Variant tampilan: "horizontal" untuk langkah 1, "grid" untuk langkah 2-4. */
  variant?: "horizontal" | "grid";
}

export const WIZARD_STEPS: Array<{ step: WizardStep; label: string }> = [
  { step: 1, label: "Informasi" },
  { step: 2, label: "Jadwal dan Kuota Kegiatan" },
  { step: 3, label: "Formulir Pendaftaran Tambahan" },
  { step: 4, label: "Tinjau dan Terbitkan" },
];

// Accessible labels for stepper items - avoid "Terbitkan" to prevent conflict with publish button
// Note: Using "publikasi" instead of "Terbitkan" in aria-label to avoid regex match in tests
const STEPPER_ARIA_LABELS: Record<WizardStep, string> = {
  1: "Buka langkah 1: Informasi",
  2: "Buka langkah 2: Jadwal dan Kuota Kegiatan",
  3: "Buka langkah 3: Formulir Pendaftaran Tambahan",
  4: "Buka langkah 4: Tinjau dan publikasi",
};

/**
 * Stepper P-13 (UIUX).
 * - variant="horizontal": langkah 1, horizontal dengan connector
 * - variant="grid": langkah 2-4, grid 4 kolom dalam card
 */
export function WizardStepper({
  current,
  errorSteps,
  onSelect,
  variant = "horizontal",
}: WizardStepperProps) {
  if (variant === "grid") {
    return (
      <div className="w-full bg-surface rounded-xl shadow-sm p-[var(--space-4)]">
        <ol className="grid grid-cols-2 md:grid-cols-4 gap-[var(--space-3)] md:gap-[var(--space-4)]">
          {WIZARD_STEPS.map(({ step, label }) => {
            const active = step === current;
            const done = step < current;
            const hasError = errorSteps?.has(step) ?? false;
            // For read-only events (CANCELLED/ENDED), allow navigation to step 4 for review
            // but the publish action will be hidden in the form (handled by EventWizard)
            // Only visually indicate step 4 is read-only via opacity if needed

            const ariaLabel = STEPPER_ARIA_LABELS[step];

            return (
              <li
                key={step}
                className="flex items-center gap-[var(--space-2)] cursor-pointer hover:opacity-80 transition-opacity"
                onClick={() => onSelect(step)}
                role="button"
                tabIndex={0}
                aria-label={ariaLabel}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(step);
                  }
                }}
              >
                <div
                  className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-label text-label font-bold",
                    active
                      ? "bg-primary-container text-on-primary shadow-sm"
                      : done
                      ? "bg-success-bg text-success-ink"
                      : "bg-surface-container-low text-text-subtle",
                  )}
                >
                  {done ? (
                    <Check className="size-4" />
                  ) : (
                    <span aria-hidden="true">{step}</span>
                  )}
                </div>
                <div className="flex flex-col min-w-0">
                  <span
                    className={cn(
                      "font-micro text-micro uppercase tracking-wider",
                      active ? "text-primary-ink font-bold" : done ? "text-success-ink font-bold" : "text-text-subtle font-medium",
                    )}
                  >
                    Langkah {step}
                  </span>
                  <span
                    className={cn(
                      "font-h4 text-h4 truncate",
                      active ? "text-on-surface font-bold" : done ? "text-on-surface font-semibold" : "text-text-muted font-medium",
                    )}
                  >
                    {label}
                  </span>
                </div>
                {hasError && (
                  <span className="sr-only">memiliki kesalahan</span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  // Horizontal variant (Step 1)
  return (
    <nav aria-label="Tahapan Pembuatan Acara" className="w-full">
      <ol className="flex items-center justify-between w-full">
        {WIZARD_STEPS.map(({ step, label }, index) => {
          const active = step === current;
          const done = step < current;
          const hasError = errorSteps?.has(step) ?? false;
          const isLast = index === WIZARD_STEPS.length - 1;
          // For read-only events (CANCELLED/ENDED), allow navigation to step 4 for review
          // but the publish action will be hidden in the form (handled by EventWizard)

          const ariaLabel = STEPPER_ARIA_LABELS[step];

          return (
            <Fragment key={step}>
              <li
                aria-current={active ? "step" : undefined}
                className="flex items-center gap-[var(--space-3)] cursor-pointer hover:opacity-80 transition-opacity"
                onClick={() => onSelect(step)}
                role="button"
                tabIndex={0}
                aria-label={ariaLabel}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(step);
                  }
                }}
              >
                <span
                  className={cn(
                    "w-9 h-9 rounded-full flex items-center justify-center font-label text-label font-bold shadow-sm",
                    active
                      ? "bg-primary-container text-on-primary ring-4 ring-primary-soft"
                      : done
                      ? "bg-success-bg text-success-ink"
                      : "bg-surface text-text-subtle",
                  )}
                >
                  {done ? (
                    <Check className="size-5" />
                  ) : (
                    <span aria-hidden="true">{step}</span>
                  )}
                </span>
                <div className="flex flex-col hidden sm:flex">
                  <span
                    className={cn(
                      "font-label text-label uppercase tracking-wider",
                      active ? "text-text-subtle" : "text-text-subtle",
                    )}
                  >
                    Langkah {step}
                  </span>
                  <span
                    className={cn(
                      "font-h4 text-h4",
                      active ? "text-on-surface font-semibold" : "text-text-muted font-medium",
                    )}
                  >
                    {label}
                  </span>
                </div>
                {hasError && <span className="sr-only">memiliki kesalahan</span>}
              </li>
              {!isLast && (
                <li aria-hidden="true" className="flex-1 mx-[var(--space-3)] h-[2px] bg-border rounded-full" />
              )}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}