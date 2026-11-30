"use client";

import type { EventStepProps } from "./step-types";
import {
  describedBy,
  WIZARD_INPUT_WITH_ICON_CLASS,
  WIZARD_SELECT_CLASS,
  WIZARD_NUMBER_INPUT_CLASS,
  WizardField,
} from "./wizard-field";

export interface StepScheduleProps extends EventStepProps {
  currentRegistered: number;
  /** FRONTEND 5.5: pilihan seleksi terkunci setelah acara terbit. */
  selectionLocked: boolean;
  /** Apakah event sudah memiliki pendaftar (digunakan untuk hint kuota & seleksi) */
  hasRegistrations?: boolean;
}

const DEADLINE_HINT =
  "Pendaftaran otomatis ditutup setelah waktu ini tercapai.";

/**
 * Langkah 2 P-13: jadwal dan kuota. `min` kuota mengikuti jumlah pendaftar
 * agar penyelenggara tidak menurunkan kapasitas di bawah pendaftar
 * (FRONTEND 5.5); server tetap memeriksa `QUOTA_BELOW_REGISTERED`.
 * Design-stitch exact match: docs/design-stitch/penyelenggara/P-13_buat-acara/desktop-langkah-2/index.html
 */
export function StepSchedule({
  values,
  errors,
  onChange,
  disabled,
  currentRegistered,
  selectionLocked,
  hasRegistrations,
}: StepScheduleProps) {
  const quotaMin = Math.max(1, currentRegistered);

  return (
    <section
      aria-labelledby="step-schedule-title"
      className="flex flex-col gap-[var(--space-6)]"
    >
      <div className="flex items-center justify-between pb-[var(--space-4)] mb-[var(--space-6)]">
        <div>
          <h2 id="step-schedule-title" className="font-h3 text-h3 text-on-surface font-bold">
            Jadwal dan Kuota Kegiatan
          </h2>
          <p className="font-small text-small text-text-subtle mt-1">
            Tentukan rentang pelaksanaan kegiatan serta kapasitas peserta maksimum.
          </p>
        </div>
        <span className="material-symbols-outlined text-text-subtle text-[24px]">calendar_month</span>
      </div>

      {/* Row 1: Waktu Mulai & Waktu Selesai */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--space-6)]">
        <WizardField
          id="waktu-mulai"
          label="Waktu mulai"
          required
          error={errors.eventDate}
          hint="Format: Hari, Tanggal Bulan Tahun, Pukul"
        >
          <div className="relative flex items-center">
            <span className="material-symbols-outlined absolute left-3 text-text-subtle text-[20px] pointer-events-none">event</span>
            <input
              id="waktu-mulai"
              type="datetime-local"
              value={values.eventDate}
              disabled={disabled}
              aria-invalid={errors.eventDate ? true : undefined}
              aria-describedby={describedBy("waktu-mulai", {
                hint: "Format: Hari, Tanggal Bulan Tahun, Pukul",
                error: errors.eventDate,
              })}
              onChange={(event) => onChange("eventDate", event.target.value)}
              className={WIZARD_INPUT_WITH_ICON_CLASS}
              placeholder="Pilih tanggal dan jam mulai..."
            />
          </div>
        </WizardField>

        <WizardField
          id="waktu-selesai"
          label="Waktu selesai"
          required
          error={errors.registrationDeadline}
          hint="Waktu harus lebih lambat dari waktu mulai kegiatan"
        >
          <div className="relative flex items-center">
            <span className="material-symbols-outlined absolute left-3 text-text-subtle text-[20px] pointer-events-none">schedule</span>
            <input
              id="waktu-selesai"
              type="datetime-local"
              value={values.registrationDeadline}
              disabled={disabled}
              aria-invalid={errors.registrationDeadline ? true : undefined}
              aria-describedby={describedBy("waktu-selesai", {
                hint: "Waktu harus lebih lambat dari waktu mulai kegiatan",
                error: errors.registrationDeadline,
              })}
              onChange={(event) =>
                onChange("registrationDeadline", event.target.value)
              }
              className={WIZARD_INPUT_WITH_ICON_CLASS}
              placeholder="Pilih tanggal dan jam selesai..."
            />
          </div>
        </WizardField>
      </div>

      {/* Row 2: Zona waktu & Batas pendaftaran */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--space-6)]">
        <WizardField
          id="zona-waktu"
          label="Zona waktu"
          required
          error={errors.eventDate}
          hint="Zona waktu yang akan ditampilkan ke calon peserta"
        >
          <div className="relative flex items-center">
            <span className="material-symbols-outlined absolute left-3 text-text-subtle text-[20px] pointer-events-none">public</span>
            <select
              id="zona-waktu"
              value={values.eventDate ? "WIB" : "WIB"} // placeholder, actual value not in form yet
              disabled={disabled}
              aria-invalid={errors.eventDate ? true : undefined}
              aria-describedby={describedBy("zona-waktu", {
                hint: "Zona waktu yang akan ditampilkan ke calon peserta",
                error: errors.eventDate,
              })}
              onChange={() => {
                // Zona waktu is handled separately in the form
              }}
              className={WIZARD_SELECT_CLASS}
            >
              <option value="WIB">WIB (Waktu Indonesia Barat, UTC+7)</option>
              <option value="WITA">WITA (Waktu Indonesia Tengah, UTC+8)</option>
              <option value="WIT">WIT (Waktu Indonesia Timur, UTC+9)</option>
            </select>
            <span className="material-symbols-outlined absolute right-3 text-text-subtle text-[20px] pointer-events-none">expand_more</span>
          </div>
        </WizardField>

        <WizardField
          id="batas-pendaftaran"
          label="Batas pendaftaran"
          required
          error={errors.registrationDeadline}
          hint={DEADLINE_HINT}
        >
          <div className="relative flex items-center">
            <span className="material-symbols-outlined absolute left-3 text-text-subtle text-[20px] pointer-events-none">event_busy</span>
            <input
              id="batas-pendaftaran"
              type="datetime-local"
              value={values.registrationDeadline}
              disabled={disabled}
              aria-invalid={errors.registrationDeadline ? true : undefined}
              aria-describedby={describedBy("batas-pendaftaran", {
                hint: DEADLINE_HINT,
                error: errors.registrationDeadline,
              })}
              onChange={(event) =>
                onChange("registrationDeadline", event.target.value)
              }
              className={WIZARD_INPUT_WITH_ICON_CLASS}
              placeholder="Pilih batas akhir pendaftaran..."
            />
          </div>
        </WizardField>
      </div>

      {/* Row 3: Kuota */}
      <WizardField
        id="kuota"
        label="Kuota peserta"
        required
        error={errors.maxQuota}
        hint={currentRegistered > 0
          ? `Minimal ${currentRegistered} orang karena sudah ada pendaftar. Maksimal kapasitas ruangan / platform`
          : "Maksimal kapasitas ruangan / platform"}
      >
        <div className="relative flex items-center">
          <span className="material-symbols-outlined absolute left-3 text-text-subtle text-[20px] pointer-events-none">group</span>
          <input
            id="kuota"
            type="number"
            min={quotaMin}
            step={1}
            value={values.maxQuota}
            disabled={disabled}
            aria-invalid={errors.maxQuota ? true : undefined}
            aria-describedby={describedBy("kuota", {
              hint:
                currentRegistered > 0
                  ? `Minimal ${currentRegistered} orang karena sudah ada pendaftar. Maksimal kapasitas ruangan / platform`
                  : "Maksimal kapasitas ruangan / platform",
              error: errors.maxQuota,
            })}
            onChange={(event) => onChange("maxQuota", event.target.value)}
            className={WIZARD_NUMBER_INPUT_CLASS}
            placeholder="Contoh: 100"
          />
          <span className="absolute right-[var(--space-4)] font-label text-label text-text-subtle pointer-events-none">Orang</span>
        </div>
      </WizardField>

      {/* Row 4: Toggle "Butuh seleksi?" */}
      <div className="pt-[var(--space-4)]">
        <div className="p-[var(--space-4)] rounded-xl bg-canvas flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--space-4)]">
          <div className="flex flex-col">
            <div className="flex items-center gap-[var(--space-2)]">
              <span className="font-body text-body text-on-surface font-bold">Butuh seleksi?</span>
              <span className="material-symbols-outlined text-text-subtle text-[18px]" title="Jika aktif, pendaftar harus disetujui kurator sebelum mendapatkan tiket">help_outline</span>
            </div>
            <p className="font-small text-small text-text-subtle mt-0.5">
              Kuota terpakai saat diterima.
            </p>
            {selectionLocked && hasRegistrations && (
              <p className="font-small text-small text-text-subtle mt-0.5" data-testid="selection-locked-hint">
                Pilihan terkunci setelah acara terbit.
              </p>
            )}
          </div>
          <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
            <input
              className="sr-only peer"
              id="selection-toggle"
              type="checkbox"
              checked={values.requiresSelection}
              disabled={disabled || selectionLocked}
              onChange={(event) => onChange("requiresSelection", event.target.checked)}
            />
            <div
              className={`
                w-14 h-8 rounded-full peer-focus:outline-none transition-colors shadow-inner
                ${selectionLocked || disabled ? "opacity-50 cursor-not-allowed" : ""}
                ${values.requiresSelection
                  ? "peer-checked:bg-primary-container peer-checked:after:translate-x-6 peer-checked:after:border-white"
                  : "bg-surface-container-highest after:bg-white after:border-gray-300"
                }
              `}
            >
              <div
                className={`
                  w-6 h-6 rounded-full transition-all
                  ${values.requiresSelection ? "translate-x-6" : "translate-x-1"}
                `}
              ></div>
            </div>
          </label>
        </div>
      </div>
    </section>
  );
}