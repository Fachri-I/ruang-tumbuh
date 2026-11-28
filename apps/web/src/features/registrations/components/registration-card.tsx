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
  | { kind: "submit"; label: string; disabled: boolean }
  | { kind: "button"; label: string; onClick?: () => void; disabled?: boolean }
  | { kind: "link"; label: string; href: string }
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
}

/**
 * Kartu pendaftaran P-02 (FRONTEND 5.3): 13 state UIUX menjadi 10 jenis dari
 * `resolveCardState`. Data acara di-*hydrate* dari Server Component, sedangkan
 * sesi (A-07) dan pendaftaran (A-16) dimuat klien agar halaman tetap ISR.
 */
export function RegistrationCard({ eventId, eventData }: RegistrationCardProps) {
  const eventQuery = useEvent(eventId);
  const sessionQuery = useSession();
  const session = sessionQuery.data ?? null;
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
  const event = eventQuery.data ?? eventData;
  const fields: DynamicFormField[] = event?.dynamicFormSchema ?? [];
  const fieldsKey = fields.map((field) => field.field).join("|");

  useEffect(() => {
    setValues(emptyDynamicFormValues(fields));
    setFieldErrors({});
    setFormError(null);
  }, [eventId, fieldsKey]);

  if (eventQuery.isPending && !event) {
    return <CardSkeleton />;
  }

  if (eventQuery.isError || !event) {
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

  if (sessionQuery.isPending || (isStudent && registrationQuery.isLoading)) {
    return <CardSkeleton />;
  }

  const state = resolveCardState(
    event,
    session,
    registrationQuery.data ?? null,
  );
  const badge = cardBadge(state, event.requiresSelection);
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

  // Solid category "from" color for "Dengan seleksi" button (persis design-stitch)
  const categoryFromColor = `bg-[var(--color-cat-${event.category.toLowerCase()}-from)] text-white`;

  switch (state.kind) {
    case "can_register":
      cta = hasForm
        ? {
            kind: "submit",
            label: state.reregister
              ? "Daftar lagi"
              : state.mode === "selection"
              ? "Ajukan pendaftaran"
              : "Daftar sekarang",
            disabled: register.isPending,
          }
        : {
            kind: "button",
            label: state.reregister
              ? "Daftar lagi"
              : state.mode === "selection"
              ? "Ajukan pendaftaran"
              : "Daftar sekarang",
            onClick: () => void submitRegistration(),
            disabled: register.isPending,
          };
      break;
    case "login_required":
      cta = {
        kind: "link",
        label: "Masuk untuk mendaftar",
        href: `/login?next=${encodeURIComponent(`/events/${eventId}`)}`,
      };
      break;
    case "email_unverified":
      cta = {
        kind: "link",
        label: "Verifikasi email",
        href: `/verify-email?next=${encodeURIComponent(`/events/${eventId}`)}`,
      };
      break;
    case "registered":
      cta = {
        kind: "link",
        label: "Lihat tiket",
        href: `/student/registrations/${state.registration.id}`,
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
      };
      break;
    case "quota_full":
      cta = { kind: "button", label: "Kuota penuh", disabled: true };
      break;
    case "registration_closed":
      cta = { kind: "button", label: "Pendaftaran ditutup", disabled: true };
      break;
    default:
      cta = null;
  }

  function renderCta(compact = false) {
    if (!cta) return null;

    if (cta.kind === "link") {
      return (
        <Link
          href={cta.href}
          className={cn(
            "inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl font-h4 text-body font-semibold w-full",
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
      return (
        <Button
          type="submit"
          form={FORM_ID}
          className={cn(
            "w-full min-h-[44px] px-5 rounded-xl font-h4 text-body font-semibold flex items-center justify-center",
            canRegisterState.mode === "selection"
              ? `${categoryFromColor} hover:opacity-90`
              : "bg-primary text-white hover:bg-primary-hover",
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
          className="w-full min-h-[44px] px-5 rounded-xl font-h4 text-body font-semibold flex items-center justify-center"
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
            "w-full min-h-[44px] px-5 rounded-xl font-h4 text-body font-semibold flex items-center justify-center cursor-not-allowed select-none",
            state.kind === "quota_full" || state.kind === "registration_closed"
              ? "bg-cat-lainnya-bg text-text-subtle"
              : "border border-border bg-surface text-primary-ink hover:bg-primary-soft"
          )}
        >
          {cta.label}
        </Button>
      );
    }

    // default primary (login_required, etc.)
    return (
      <Button
        onClick={cta.onClick}
        disabled={isDisabled}
        className={cn(
          "w-full min-h-[44px] px-5 rounded-xl font-h4 text-body font-semibold flex items-center justify-center",
          "bg-primary text-white hover:bg-primary-hover transition-all shadow-sm",
          "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
        )}
      >
        {cta.label}
      </Button>
    );
  }

  // Determine if this is the "simple" variant (no border, shadow-slate-900/5)
  const isSimpleVariant =
    state.kind === "can_register" &&
    !hasForm &&
    !state.reregister &&
    state.mode !== "selection";

  return (
    <>
      <section
        aria-labelledby="registration-heading"
        className={cn(
          "flex flex-col gap-6 rounded-xl shadow-sm",
          isSimpleVariant
            ? "bg-surface p-6 shadow-slate-900/5"
            : "border border-border bg-surface p-6"
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="registration-heading"
            className={cn(
              "font-h3 text-h3 text-text",
              "md:font-h3 md:text-h3 font-h4 text-[16px] font-semibold"
            )}
          >
            Pendaftaran
          </h2>
          <span
            className={cn(
              "inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-label font-semibold",
              BADGE_CLASS[badge.tone],
            )}
          >
            {badge.label}
          </span>
        </div>

        {state.kind !== "event_cancelled" ? (
          <>
            {/* Quota Meter — persis design-stitch */}
            <div className="flex flex-col gap-2.5 md:gap-2.5 gap-1.5">
              <div className="flex items-center justify-between">
                <span className={cn("font-body text-body font-medium text-text", "md:font-body md:text-body font-small text-small")}>
                  {event.currentRegistered} / {event.maxQuota} terisi
                </span>
                <span className="font-label text-label text-text-subtle">
                  {Math.round((event.currentRegistered / Math.max(1, event.maxQuota)) * 100)}%
                </span>
              </div>
              <div
                className={cn(
                  "w-full rounded-full h-2.5 overflow-hidden",
                  "md:bg-slate-100 md:h-2.5 bg-surface-container h-2"
                )}
              >
                <div
                  className={cn(
                    "bg-primary h-2.5 rounded-full transition-all duration-500 ease-out",
                    "md:bg-primary md:h-2.5 bg-primary-container h-full"
                  )}
                  style={{ width: `${Math.round((event.currentRegistered / Math.max(1, event.maxQuota)) * 100)}%` }}
                />
              </div>
            </div>

            {/* Deadline — persis design-stitch */}
            <p className={cn("flex items-center gap-2 text-text-muted", "md:text-text-muted text-small font-small text-text-muted")}>
              <span className="material-symbols-outlined text-[18px] text-text-subtle select-none shrink-0" aria-hidden="true">
                schedule
              </span>
              <span className={cn("font-small text-small", "md:font-small md:text-small")}>
                Batas pendaftaran:{" "}
                <DateTime value={event.registrationDeadline} mode="full" />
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
