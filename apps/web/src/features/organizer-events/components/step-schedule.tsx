"use client";

import { ClipboardCheck } from "lucide-react";
import type { EventStepProps } from "./step-types";
import { describedBy, WIZARD_INPUT_CLASS, WizardField } from "./wizard-field";

export interface StepScheduleProps extends EventStepProps {
  currentRegistered: number;
  /** FRONTEND 5.5: pilihan seleksi terkunci setelah acara terbit. */
  selectionLocked: boolean;
}

const DEADLINE_HINT =
  "Pendaftaran otomatis ditutup setelah waktu ini tercapai.";
const EVENT_DATE_HINT = "Waktu mengikuti zona perangkat Anda (WIB/WITA/WIT).";

/**
 * Langkah 2 P-13: jadwal dan kuota. `min` kuota mengikuti jumlah pendaftar
 * agar penyelenggara tidak menurunkan kapasitas di bawah pendaftar
 * (FRONTEND 5.5); server tetap memeriksa `QUOTA_BELOW_REGISTERED`.
 */
export function StepSchedule({
  values,
  errors,
  onChange,
  disabled,
  currentRegistered,
  selectionLocked,
}: StepScheduleProps) {
  const quotaMin = Math.max(1, currentRegistered);

  return (
    <section
      aria-labelledby="step-schedule-title"
      className="flex flex-col gap-[var(--space-5)]"
    >
      <div className="flex flex-col gap-[var(--space-1)]">
        <h2 id="step-schedule-title" className="text-h3 font-bold text-text">
          Jadwal dan kuota
        </h2>
        <p className="text-body text-text-muted">
          Tentukan rentang pelaksanaan kegiatan serta kapasitas peserta
          maksimum.
        </p>
      </div>

      <WizardField
        id="event-date"
        label="Waktu pelaksanaan"
        error={errors.eventDate}
        hint={EVENT_DATE_HINT}
      >
        <input
          id="event-date"
          type="datetime-local"
          value={values.eventDate}
          disabled={disabled}
          aria-invalid={errors.eventDate ? true : undefined}
          aria-describedby={describedBy("event-date", {
            hint: EVENT_DATE_HINT,
            error: errors.eventDate,
          })}
          onChange={(event) => onChange("eventDate", event.target.value)}
          className={WIZARD_INPUT_CLASS}
        />
      </WizardField>

      <WizardField
        id="event-deadline"
        label="Batas pendaftaran"
        error={errors.registrationDeadline}
        hint={DEADLINE_HINT}
      >
        <input
          id="event-deadline"
          type="datetime-local"
          value={values.registrationDeadline}
          disabled={disabled}
          aria-invalid={errors.registrationDeadline ? true : undefined}
          aria-describedby={describedBy("event-deadline", {
            hint: DEADLINE_HINT,
            error: errors.registrationDeadline,
          })}
          onChange={(event) =>
            onChange("registrationDeadline", event.target.value)
          }
          className={WIZARD_INPUT_CLASS}
        />
      </WizardField>

      <WizardField
        id="event-quota"
        label="Kuota peserta"
        error={errors.maxQuota}
        hint={
          currentRegistered > 0
            ? `Minimal ${currentRegistered} orang karena sudah ada pendaftar. Maksimal kapasitas ruangan atau platform.`
            : "Maksimal kapasitas ruangan atau platform."
        }
      >
        <div className="flex max-w-[220px] items-center gap-[var(--space-2)]">
          <input
            id="event-quota"
            type="number"
            inputMode="numeric"
            min={quotaMin}
            step={1}
            value={values.maxQuota}
            disabled={disabled}
            aria-invalid={errors.maxQuota ? true : undefined}
            aria-describedby={describedBy("event-quota", {
              hint:
                currentRegistered > 0
                  ? `Minimal ${currentRegistered} orang karena sudah ada pendaftar. Maksimal kapasitas ruangan atau platform.`
                  : "Maksimal kapasitas ruangan atau platform.",
              error: errors.maxQuota,
            })}
            onChange={(event) => onChange("maxQuota", event.target.value)}
            className={WIZARD_INPUT_CLASS}
          />
          <span className="text-body text-text-muted">Orang</span>
        </div>
      </WizardField>

      <fieldset className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-4)]">
        <legend className="flex items-center gap-[var(--space-2)] px-[var(--space-1)] text-label font-semibold text-text">
          <ClipboardCheck aria-hidden="true" className="size-4" />
          Butuh seleksi?
        </legend>

        <label className="flex items-start gap-[var(--space-2)] text-body text-text">
          <input
            type="checkbox"
            checked={values.requiresSelection}
            disabled={disabled || selectionLocked}
            aria-describedby={describedBy("event-selection", {
              hint: selectionLocked
                ? "Pilihan terkunci setelah acara terbit."
                : "Aktifkan bila pendaftar perlu diseleksi sebelum diterima.",
              error: errors.requiresSelection,
            })}
            onChange={(event) =>
              onChange("requiresSelection", event.target.checked)
            }
            className="mt-1 size-4 rounded border-border-strong text-primary"
          />
          <span>
            Peserta diseleksi sebelum diterima
            <span
              id="event-selection-hint"
              className="mt-[var(--space-1)] block text-small text-text-subtle"
            >
              {selectionLocked
                ? "Pilihan terkunci setelah acara terbit."
                : "Aktifkan bila pendaftar perlu diseleksi sebelum diterima."}
            </span>
          </span>
        </label>

        {errors.requiresSelection ? (
          <p
            id="event-selection-error"
            role="alert"
            className="text-small text-danger-ink"
          >
            {errors.requiresSelection}
          </p>
        ) : null}
      </fieldset>
    </section>
  );
}
