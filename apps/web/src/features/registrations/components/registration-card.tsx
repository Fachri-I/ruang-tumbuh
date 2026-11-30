"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import {
  buildResponsesSchema,
  type CreateRegistrationRequest,
  type DynamicFormField,
  type DynamicFormResponses,
} from "@ruang-tumbuh/shared";
import {
  DynamicFormRenderer,
  emptyDynamicFormValues,
  toDynamicFormResponses,
  type DynamicFormErrors,
  type DynamicFormValues,
} from "@/components/dynamic-form/dynamic-form-renderer";
import type { EventDetail } from "@/lib/types/contracts";
import { Alert } from "@/components/feedback/alert";
import { ErrorState } from "@/components/feedback/error-state";
import { DateTime } from "@/components/shared/date-time";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/auth/hooks";
import { useEvent } from "@/features/catalog/hooks";
import { ApiError } from "@/lib/api/errors";
import { registrationLabel } from "@/lib/format/status-labels";
import { cn } from "@/lib/utils";
import {
  useCancelRegistration,
  useMyRegistrationForEvent,
  useRegisterForEvent,
} from "../hooks";
import { resolveCardState, type CardState } from "../resolve-card-state";

const FORM_ID = "registration-form";

type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

const BADGE_CLASS: Record<BadgeTone, string> = {
  success: "border-success-border bg-success-bg text-success-ink",
  warning: "border-warning-border bg-warning-bg text-warning-ink",
  danger: "border-danger-border bg-danger-bg text-danger-ink",
  info: "border-info-border bg-info-bg text-info-ink",
  neutral: "border-border bg-canvas text-text-muted",
};

interface CardBadge {
  label: string;
  tone: BadgeTone;
}

function cardBadge(state: CardState, requiresSelection: boolean): CardBadge {
  switch (state.kind) {
    case "event_cancelled":
      return { label: "Acara dibatalkan", tone: "danger" };
    case "viewed_by_organizer":
      return { label: "Penyelenggara", tone: "neutral" };
    case "registered":
      return {
        label: registrationLabel(requiresSelection),
        tone: "success",
      };
    case "pending":
      return { label: "Menunggu seleksi", tone: "warning" };
    case "rejected":
      return { label: "Ditolak", tone: "danger" };
    case "registration_closed":
      return { label: "Pendaftaran ditutup", tone: "warning" };
    case "quota_full":
      return { label: "Kuota penuh", tone: "warning" };
    case "login_required":
      return { label: "Belum login", tone: "neutral" };
    case "email_unverified":
      return { label: "Email belum terverifikasi", tone: "warning" };
    case "can_register":
      if (state.reregister) {
        return { label: "Pendaftaran dibatalkan", tone: "info" };
      }
      if (state.mode === "selection") {
        return { label: "Dengan seleksi", tone: "info" };
      }
      return state.hasForm
        ? { label: "Dengan form tambahan", tone: "info" }
        : { label: "Tanpa seleksi", tone: "neutral" };
  }
}

type Cta =
  | { kind: "submit"; label: string; disabled: boolean; isSimple: boolean }
  | { kind: "button"; label: string; onClick?: () => void; disabled?: boolean; isSimple: boolean }
  | { kind: "link"; label: string; href: string; isSimple: boolean }
  | null;

function CardSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-6 rounded-xl border border-border bg-surface p-6 shadow-sm"
    >
      <span className="sr-only">Memuat status pendaftaran…</span>
      <div aria-hidden="true" className="flex flex-col gap-4">
        <div className="h-6 w-32 animate-pulse rounded bg-border" />
        <div className="h-2.5 w-full animate-pulse rounded-full bg-slate-100" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-border" />
        <div className="h-11 w-full animate-pulse rounded-lg bg-border" />
      </div>
    </div>
  );
}

export interface RegistrationCardProps {
  eventId: string;
  /** Event data already fetched by the Server Component, used to avoid
   * hydration mismatch by rendering the same HTML on server and client. */
  eventData?: EventDetail;
  /** Callback to open registration dialog (for event detail pages) */
  onOpenDialog?: (event: EventDetail) => void;
  /** Initial session data from Server Component to avoid "Belum login" flash */
  initialSession?: import("@ruang-tumbuh/shared").Account | null;
}

/**
 * Kartu pendaftaran P-02 (FRONTEND 5.3): 13 state UIUX menjadi 10 jenis dari
 * `resolveCardState`. Data acara di-*hydrate* dari Server Component, sedangkan
 * sesi (A-07) dan pendaftaran (A-16) dimuat klien agar halaman tetap ISR.
 * Render segera dengan eventData, sesi update di background.
 */
export function RegistrationCard({
  eventId,
  eventData,
  onOpenDialog,
  initialSession,
}: RegistrationCardProps) {
  const eventQuery = useEvent(eventId);
  const sessionQuery = useSession();
  // Use initialSession from server as fallback before query resolves
  const session = sessionQuery.data ?? initialSession ?? null;
  const isStudent = session?.accountType === "STUDENT";
  const registrationQuery = useMyRegistrationForEvent(eventId, isStudent);

  const register = useRegisterForEvent(eventId);
  const cancel = useCancelRegistration(eventId);

  const [values, setValues] = useState<DynamicFormValues>({});
  const [fieldErrors, setFieldErrors] = useState<DynamicFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: "success" | "danger";
    message: string;
  } | null>(null);
  // Prioritaskan eventData dari server (ISR), fallback ke client query
  const event = eventData ?? eventQuery.data;
  const fields: DynamicFormField[] = event?.dynamicFormSchema ?? [];
  const fieldsKey = fields.map((field) => field.field).join("|");

  useEffect(() => {
    setValues(emptyDynamicFormValues(fields));
    setFieldErrors({});
    setFormError(null);
  }, [eventId, fieldsKey]);

  // Hanya skeleton jika TIDAK ADA eventData DAN query pending
  if (eventQuery.isPending && !eventData) {
    return <CardSkeleton />;
  }

  if ((eventQuery.isError || !event) && !eventData) {
    return (
      <ErrorState
        error={
          eventQuery.error instanceof ApiError
            ? eventQuery.error
            : { message: "Gagal memuat status pendaftaran. Coba lagi." }
        }
        onRetry={() => void eventQuery.refetch()}
      />
    );
  }

  // event sudah pasti defined di sini (guard di atas)
  const currentEvent = event!;

  // JANGAN tunggu sessionQuery — render dengan session=null (akan show "Belum login")
  // Session akan update di background dan trigger re-render via React Query
  const state = resolveCardState(
    currentEvent,
    session,
    registrationQuery.data ?? null,
  );
  const badge = cardBadge(state, currentEvent.requiresSelection);
  const hasForm = fields.length > 0;

  function handleChange(field: string, value: string | boolean) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) =>
      previous[field] ? { ...previous, [field]: undefined } : previous,
    );
  }

  async function submitRegistration() {
    setFormError(null);
    setNotice(null);
    setFieldErrors({});

    let input: CreateRegistrationRequest = {};

    if (hasForm) {
      const parsed = buildResponsesSchema(fields).safeParse(
        toDynamicFormResponses(fields, values),
      );

      if (!parsed.success) {
        const next: DynamicFormErrors = {};

        for (const issue of parsed.error.issues) {
          const key = issue.path[0];

          if (typeof key === "string" && !next[key]) {
            next[key] = issue.message;
          }
        }

        setFieldErrors(next);
        setFormError("Periksa kembali jawaban formulir.");
        return;
      }

      input = { dynamicFormResponses: parsed.data as DynamicFormResponses };
    }

    try {
      const registration = await register.mutateAsync(input);
      setNotice({
        tone: "success",
        message:
          registration.status === "PENDING"
            ? "Pendaftaran diterima sistem dan sedang menunggu seleksi."
            : "Pendaftaran berhasil. Sampai jumpa di acara!",
      });
    } catch (error) {
      handleRegisterError(error);
    }
  }

  function handleRegisterError(error: unknown) {
    if (!(error instanceof ApiError)) {
      setFormError("Terjadi kesalahan. Coba lagi.");
      return;
    }

    switch (error.code) {
      case "QUOTA_FULL":
      case "REGISTRATION_CLOSED":
      case "EVENT_CANCELLED":
        setFormError(error.message);
        void eventQuery.refetch();
        return;
      case "ALREADY_REGISTERED":
      case "REGISTRATION_REJECTED":
        setFormError(error.message);
        void registrationQuery.refetch();
        return;
      case "EMAIL_NOT_VERIFIED":
        setFormError(error.message);
        void sessionQuery.refetch();
        return;
      default:
        break;
    }

    if (error.status === 422) {
      const next: DynamicFormErrors = {};

      for (const detail of error.details) {
        const key = detail.field?.startsWith("dynamicFormResponses.")
          ? detail.field.slice("dynamicFormResponses.".length)
          : null;

        if (key && !next[key]) {
          next[key] = detail.message;
        }
      }

      setFieldErrors(next);
      setFormError(
        Object.keys(next).length > 0
          ? "Periksa kembali jawaban formulir."
          : error.message,
      );
      return;
    }

    setFormError(error.message);
  }

  let cta: Cta = null;

// Solid blue color for "Ajukan pendaftaran" button (persis design-stitch desktop & mobile)
// Design-stitch: desktop bg-cat-seminar-from (#2563EB), mobile bg-primary-container (#2563EB)
// Kedua warna sama = biru. Gunakan var(--color-primary) yang sudah didefinisikan di @theme.
  const selectionButtonColorVar = `var(--color-primary)`;

  // Simple variant: tanpa form, bukan reregister, bukan selection → h-11 rounded-lg (design-stitch line 206)
  const isSimpleButton =
    state.kind === "can_register" &&
    !hasForm &&
    !state.reregister &&
    state.mode !== "selection";

  // Check if we should use dialog (event detail page with form/selection)
  const shouldUseDialog =
    onOpenDialog &&
    state.kind === "can_register" &&
    (hasForm || state.mode === "selection");

  switch (state.kind) {
    case "can_register":
      if (shouldUseDialog) {
        cta = {
          kind: "button",
          label: state.reregister
            ? "Daftar lagi"
            : state.mode === "selection"
            ? "Ajukan pendaftaran"
            : "Daftar sekarang",
          onClick: () => onOpenDialog!(currentEvent),
          disabled: register.isPending,
          isSimple: true,
        };
      } else if (hasForm) {
        cta = {
          kind: "submit",
          label: state.reregister
            ? "Daftar lagi"
            : state.mode === "selection"
            ? "Ajukan pendaftaran"
            : "Daftar sekarang",
          disabled: register.isPending,
          isSimple: false,
        };
      } else {
        cta = {
          kind: "button",
          label: state.reregister
            ? "Daftar lagi"
            : state.mode === "selection"
            ? "Ajukan pendaftaran"
            : "Daftar sekarang",
          onClick: () => void submitRegistration(),
          disabled: register.isPending,
          isSimple: isSimpleButton,
        };
      }
      break;
    case "login_required":
      cta = {
        kind: "link",
        label: "Masuk untuk mendaftar",
        href: `/login?next=${encodeURIComponent(`/events/${eventId}`)}`,
        isSimple: false,
      };
      break;
    case "email_unverified":
      cta = {
        kind: "link",
        label: "Verifikasi email",
        href: `/verify-email?next=${encodeURIComponent(`/events/${eventId}`)}`,
        isSimple: false,
      };
      break;
    case "registered":
      cta = {
        kind: "link",
        label: "Lihat tiket",
        href: `/student/registrations/${state.registration.id}`,
        isSimple: false,
      };
      break;
    case "pending":
      cta = {
        kind: "button",
        label: "Batalkan pengajuan",
        onClick: async () => {
          try {
            await cancel.mutateAsync(state.registration.id);
            setNotice({ tone: "success", message: "Pendaftaran dibatalkan." });
          } catch (error) {
            setNotice({
              tone: "danger",
              message:
                error instanceof ApiError
                  ? error.message
                  : "Gagal membatalkan pendaftaran. Coba lagi.",
            });
          }
        },
        isSimple: false,
      };
      break;
    case "quota_full":
      cta = { kind: "button", label: "Kuota penuh", disabled: true, isSimple: false };
      break;
    case "registration_closed":
      cta = { kind: "button", label: "Pendaftaran ditutup", disabled: true, isSimple: false };
      break;
    default:
      cta = null;
  }

  function renderCta(compact = false) {
    if (!cta) return null;

    const buttonClasses = cta.isSimple
      ? "h-11 px-5 rounded-lg"
      : "min-h-[44px] px-5 rounded-xl";

    if (cta.kind === "link") {
      return (
        <Link
          href={cta.href}
          className={cn(
            "inline-flex items-center justify-center font-h4 text-body font-semibold w-full",
            buttonClasses,
            "bg-primary text-white hover:bg-primary-hover transition-all shadow-sm",
            "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
            compact && "shadow-sm"
          )}
        >
          {cta.label}
        </Link>
      );
    }

    if (cta.kind === "submit") {
      const canRegisterState = state as Extract<CardState, { kind: "can_register" }>;
      const isSelection = canRegisterState.mode === "selection";
      // Untuk mode selection, gunakan plain button agar match design-stitch (bg-cat-*-from text-on-primary)
      // Design-stitch: h-11 px-5 rounded-lg, hover:bg-primary-hover, active:bg-cat-*-to
      // Pakai inline style untuk background (CSS variable), hover/active via class
      if (isSelection) {
        return (
          <button
            type="submit"
            form={FORM_ID}
            style={{ backgroundColor: selectionButtonColorVar }}
            className={cn(
              "w-full font-h4 text-body font-semibold flex items-center justify-center text-on-primary",
              buttonClasses,
              "hover:bg-primary-hover active:bg-primary-hover",
              "shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 transition-all"
            )}
            disabled={cta.disabled}
            aria-busy={cta.disabled}
          >
            {cta.disabled ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : null}
            {cta.label}
          </button>
        );
      }
      return (
        <Button
          type="submit"
          form={FORM_ID}
          className={cn(
            "w-full font-h4 text-body font-semibold flex items-center justify-center",
            buttonClasses,
            "bg-primary text-white hover:bg-primary-hover",
            "shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 transition-all"
          )}
          disabled={cta.disabled}
          aria-busy={cta.disabled}
        >
          {cta.disabled ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          {cta.label}
        </Button>
      );
    }

    // button kind
    const isPending = state.kind === "pending";
    const isDisabled = cta.disabled ?? false;

    if (isPending && !compact) {
      return (
        <Button
          variant="danger-outline"
          onClick={cta.onClick}
          disabled={isDisabled}
          className={cn(
            "w-full font-h4 text-body font-semibold flex items-center justify-center",
            buttonClasses
          )}
        >
          {cta.label}
        </Button>
      );
    }

    // disabled states (quota_full, registration_closed, email_unverified)
    if (isDisabled) {
      return (
        <Button
          onClick={cta.onClick}
          disabled={true}
          className={cn(
            "w-full font-h4 text-body font-semibold flex items-center justify-center cursor-not-allowed select-none",
            buttonClasses,
            state.kind === "quota_full" || state.kind === "registration_closed"
              ? "bg-cat-lainnya-bg text-text-subtle"
              : "border border-border bg-surface text-primary-ink hover:bg-primary-soft"
          )}
        >
          {cta.label}
        </Button>
      );
    }

    // default primary (login_required, can_register selection/button, etc.)
    const isSelectionCta =
      state.kind === "can_register" && state.mode === "selection";
    // Untuk selection CTA, gunakan plain button agar match design-stitch
    // Design-stitch: h-11 px-5 rounded-lg, hover:bg-primary-hover, active:bg-cat-*-to
    // Pakai inline style untuk background (CSS variable)
    if (isSelectionCta) {
      return (
        <button
          type="button"
          onClick={cta.onClick}
          disabled={isDisabled}
          style={{ backgroundColor: selectionButtonColorVar }}
          className={cn(
            "w-full font-h4 text-body font-semibold flex items-center justify-center text-on-primary",
            buttonClasses,
            "hover:bg-primary-hover active:bg-primary-hover",
            "transition-all shadow-sm",
            "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
          )}
        >
          {cta.label}
        </button>
      );
    }
    return (
      <Button
        onClick={cta.onClick}
        disabled={isDisabled}
        className={cn(
          "w-full font-h4 text-body font-semibold flex items-center justify-center",
          buttonClasses,
          "bg-primary text-white hover:bg-primary-hover",
          "transition-all shadow-sm",
          "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
        )}
      >
        {cta.label}
      </Button>
    );
  }

  // Semua varian pakai border border-border persis design-stitch
  return (
    <>
      <section
        aria-labelledby="registration-heading"
        className="flex flex-col gap-3.5 md:gap-6 rounded-xl border border-border bg-surface p-4 md:p-6 shadow-sm"
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="registration-heading"
            className="font-h4 text-[16px] font-semibold text-text md:font-h3 md:text-h3"
          >
            Pendaftaran
          </h2>
          <span
            suppressHydrationWarning
            className={cn(
              "inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 font-label text-micro font-semibold select-none",
              BADGE_CLASS[badge.tone],
            )}
          >
            {badge.label}
          </span>
        </div>

        {state.kind !== "event_cancelled" ? (
          <>
            {/* Quota Meter — persis design-stitch (responsif) */}
            <div className="flex flex-col gap-1.5 md:gap-2.5">
              <div className="flex items-center justify-between text-small font-small md:text-body md:font-body">
                <span className="text-text-muted md:hidden">Kuota peserta</span>
                <span className="hidden md:inline font-medium text-text">
                  {currentEvent.currentRegistered} / {currentEvent.maxQuota} terisi
                </span>
                <span className="font-semibold text-text md:hidden">
                  {currentEvent.currentRegistered} / {currentEvent.maxQuota} terisi
                </span>
                <span className="hidden md:inline font-label text-label text-text-subtle">
                  {Math.round((currentEvent.currentRegistered / Math.max(1, currentEvent.maxQuota)) * 100)}%
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 md:h-2.5 overflow-hidden">
                <div
                  className="bg-primary h-2 md:h-2.5 rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${Math.round((currentEvent.currentRegistered / Math.max(1, currentEvent.maxQuota)) * 100)}%` }}
                />
              </div>
            </div>

            {/* Deadline — persis design-stitch */}
            <p className="flex items-center gap-2 text-small font-small text-text-muted md:text-body md:font-body">
              <span className="material-symbols-outlined text-[18px] text-text-subtle select-none shrink-0" aria-hidden="true">
                schedule
              </span>
              <span>
                Batas pendaftaran:{" "}
                <DateTime value={currentEvent.registrationDeadline} mode="full" />
              </span>
            </p>
          </>
        ) : null}

        {notice ? (
          <Alert tone={notice.tone === "danger" ? "danger" : "success"}>
            {notice.message}
          </Alert>
        ) : null}

        {registrationQuery.isError ? (
          <Alert
            tone="warning"
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void registrationQuery.refetch()}
              >
                Coba lagi
              </Button>
            }
          >
            Status pendaftaran tidak dapat dimuat.
          </Alert>
        ) : null}

        {state.kind === "event_cancelled" ? (
          <>
            <div className="flex items-start gap-3 text-[#B91C1C]">
              <span className="material-symbols-outlined text-[20px] select-none shrink-0 mt-0.5">
                cancel
              </span>
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-h4 text-sm font-semibold">
                  Acara dibatalkan
                </span>
                <p className="font-small text-small leading-relaxed text-[#B91C1C]">
                  {state.reason?.trim() || "Kegiatan ini dibatalkan oleh penyelenggara karena kendala operasional. (sample copy)"}
                </p>
              </div>
            </div>
          </>
        ) : null}

        {state.kind === "viewed_by_organizer" ? (
          <Alert tone="info" title="Anda masuk sebagai penyelenggara">
            Pendaftaran hanya tersedia untuk akun mahasiswa.
          </Alert>
        ) : null}

        {state.kind === "registered" ? (
          <p className="text-body text-text-muted">
            Terdaftar sejak{" "}
            <DateTime value={state.registration.registrationDate} mode="full" />
            . Tunjukkan tiket saat acara berlangsung.
          </p>
        ) : null}

        {state.kind === "pending" ? (
          <p className="text-body text-text-muted">
            Pengajuan Anda sedang menunggu seleksi penyelenggara. Tiket tersedia
            setelah Anda diterima.
          </p>
        ) : null}

        {state.kind === "rejected" ? (
          <>
            <Alert tone="danger" title="Pendaftaran tidak diterima">
              {state.note?.trim() || "Penyelenggara tidak menyertakan catatan."}
            </Alert>
            <p className="text-small text-text-muted">
              Keputusan ini final; Anda tidak dapat mendaftar lagi pada acara
              ini.
            </p>
          </>
        ) : null}

        {state.kind === "registration_closed" ? (
          <p className="text-small text-text-muted">
            {state.ended
              ? "Kegiatan ini sudah selesai."
              : "Pendaftaran sudah ditutup."}
          </p>
        ) : null}

        {state.kind === "quota_full" ? (
          <p className="text-small text-text-muted">
            Semua kursi sudah terisi.
          </p>
        ) : null}

        {state.kind === "login_required" ? (
          <p className="text-small text-text-muted">
            Masuk dengan akun mahasiswa untuk mendaftar.
          </p>
        ) : null}

        {state.kind === "email_unverified" && session ? (
          <div className="rounded-xl bg-warning-bg border border-warning-border p-4 flex items-start gap-3 text-warning-ink">
            <span className="material-symbols-outlined text-[20px] select-none shrink-0 mt-0.5">
              warning
            </span>
            <div className="flex flex-col gap-1 min-w-0">
              <p className="font-small text-small leading-relaxed text-warning-ink">
                Verifikasi email Anda untuk mendaftar.
              </p>
            </div>
          </div>
        ) : null}

        {state.kind === "can_register" ? (
          <>
            {state.reregister ? (
              <p className="text-small text-text-muted">
                Pendaftaran sebelumnya dibatalkan. Anda dapat mendaftar lagi
                selama kuota masih tersedia.
              </p>
            ) : null}
            {state.mode === "selection" ? (
              <p className="text-small text-text-muted">
                Acara ini menerapkan seleksi. Kuota terpakai saat Anda diterima.
              </p>
            ) : null}

            {shouldUseDialog ? (
              // Dialog mode: only show CTA button, form is in dialog
              <div className="flex flex-col gap-3">
                {formError ? <Alert tone="warning">{formError}</Alert> : null}
                {renderCta()}
              </div>
            ) : (
              // Inline form mode (default for other pages)
              <form
                id={FORM_ID}
                noValidate
                onSubmit={(submitEvent) => {
                  submitEvent.preventDefault();
                  void submitRegistration();
                }}
                className="flex flex-col gap-4"
              >
                {hasForm ? (
                  <DynamicFormRenderer
                    fields={fields}
                    values={values}
                    errors={fieldErrors}
                    onChange={handleChange}
                    disabled={register.isPending}
                  />
                ) : null}

                {formError ? <Alert tone="warning">{formError}</Alert> : null}

                {renderCta()}
              </form>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-3">
            {formError ? <Alert tone="warning">{formError}</Alert> : null}
            {renderCta()}
            {state.kind === "registered" ? (
              <Button
                variant="danger-outline"
                className="w-full min-h-[44px] px-5 rounded-xl font-h4 text-body font-semibold flex items-center justify-center"
                onClick={async () => {
                  try {
                    await cancel.mutateAsync(state.registration.id);
                    setNotice({ tone: "success", message: "Pendaftaran dibatalkan." });
                  } catch (error) {
                    setNotice({
                      tone: "danger",
                      message:
                        error instanceof ApiError
                          ? error.message
                          : "Gagal membatalkan pendaftaran. Coba lagi.",
                    });
                  }
                }}
              >
                Batalkan pendaftaran
              </Button>
            ) : null}
          </div>
        )}
      </section>

      {/* Sticky Bottom Bar (mobile) — persis design-stitch */}
      {cta && state.kind === "can_register" ? (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-surface border-t border-border h-14 flex items-center px-4 shadow-[0_-2px_10px_rgba(0,0,0,0.04)] lg:hidden">
          <div className="mx-auto w-full max-w-[var(--content-max)]">
            {renderCta(true)}
          </div>
        </div>
      ) : null}
    </>
  );
}
