"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  DynamicFormSchemaArray,
  eventPublishSchema,
  eventStep1Schema,
  eventStep2Schema,
} from "@ruang-tumbuh/shared";
import type { ZodIssue } from "zod";
import { Alert } from "@/components/feedback/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, type FieldDetail } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import type { OrganizerEvent } from "@/lib/types/contracts";
import {
  firstStepForFields,
  stepForField,
  type WizardStep,
} from "../field-step-map";
import {
  buildCreateBody,
  buildUpdateBody,
  diffEventForm,
  EMPTY_EVENT_FORM,
  fromOrganizerEvent,
  toPublishInput,
  toStep1Input,
  toStep2Input,
  type EventFormKey,
  type EventFormValues,
} from "../form-values";
import { useCreateEvent, usePublishEvent, useUpdateEvent } from "../hooks";
import { StepFormBuilder } from "./step-form-builder";
import { StepInformation } from "./step-information";
import { StepReview } from "./step-review";
import { StepSchedule } from "./step-schedule";
import type { EventFormErrors } from "./step-types";
import { WIZARD_STEPS, WizardStepper } from "./wizard-stepper";

const FORM_KEYS: EventFormKey[] = [
  "title",
  "category",
  "location",
  "description",
  "posterKey",
  "eventDate",
  "registrationDeadline",
  "maxQuota",
  "requiresSelection",
  "dynamicFormSchema",
];

const STEP_LABELS: Record<WizardStep, string> = {
  1: "Informasi",
  2: "Jadwal dan kuota",
  3: "Form pendaftaran",
  4: "Tinjau dan terbitkan",
};

type FormNotice =
  | { tone: "success"; text: string }
  | { tone: "danger"; text: string; issues: string[] };

function rootFormKey(field: string | undefined): EventFormKey | null {
  if (!field) return null;

  const root = field.split(".")[0] ?? "";

  return FORM_KEYS.includes(root as EventFormKey)
    ? (root as EventFormKey)
    : null;
}

/** `ZodIssue` menjadi galat per field; issue pertama per field dipertahankan. */
function errorsFromIssues(issues: ZodIssue[]): EventFormErrors {
  const errors: EventFormErrors = {};

  for (const issue of issues) {
    const key = rootFormKey(String(issue.path[0] ?? ""));

    if (key && !errors[key]) errors[key] = issue.message;
  }

  return errors;
}

interface ParseLike {
  success: boolean;
  error?: { issues: ZodIssue[] };
}

function validated(result: ParseLike): EventFormErrors {
  return result.success ? {} : errorsFromIssues(result.error?.issues ?? []);
}

/**
 * Validasi klien per langkah (FRONTEND 5.5). Langkah 2 memakai
 * `eventStep2Schema`; batas kuota di bawah pendaftar diperiksa lokal agar
 * pesan muncul sebelum server menjawab `QUOTA_BELOW_REGISTERED`.
 */
function validateStep(
  step: WizardStep,
  values: EventFormValues,
  currentRegistered: number,
): EventFormErrors {
  switch (step) {
    case 1:
      return validated(eventStep1Schema.safeParse(toStep1Input(values)));
    case 2: {
      const errors = validated(
        eventStep2Schema.safeParse(toStep2Input(values)),
      );
      const quota = Number(values.maxQuota);

      if (
        values.maxQuota.trim() !== "" &&
        Number.isFinite(quota) &&
        quota < currentRegistered
      ) {
        errors.maxQuota = `Kuota tidak boleh di bawah jumlah pendaftar (${currentRegistered}).`;
      }

      return errors;
    }
    case 3:
      return validated(
        DynamicFormSchemaArray.safeParse(values.dynamicFormSchema),
      );
    case 4:
      return validated(eventPublishSchema.safeParse(toPublishInput(values)));
    default:
      return {};
  }
}

function hasErrors(errors: EventFormErrors): boolean {
  return Object.keys(errors).length > 0;
}

export interface EventWizardProps {
  /** `undefined` untuk P-13 buat acara baru. */
  event?: OrganizerEvent;
  initialStep?: WizardStep;
}

/**
 * Wizard 4 langkah P-13 (FRONTEND 5.5). Draf disimpan per langkah: A-25
 * sekali di awal, lalu A-27 hanya field yang berubah. Langkah 4 menerbitkan
 * lewat A-28; `422` dipetakan ke langkah pemilik field melalui `FIELD_STEP`.
 */
export function EventWizard({
  event: initialEvent,
  initialStep = 1,
}: EventWizardProps) {
  const router = useRouter();
  const createMutation = useCreateEvent();
  const updateMutation = useUpdateEvent();
  const publishMutation = usePublishEvent();

  const [event, setEvent] = useState<OrganizerEvent | null>(
    initialEvent ?? null,
  );
  const [eventId, setEventId] = useState<string | undefined>(initialEvent?.id);
  const [baseline, setBaseline] = useState<EventFormValues>(
    initialEvent ? fromOrganizerEvent(initialEvent) : EMPTY_EVENT_FORM,
  );
  const [values, setValues] = useState<EventFormValues>(baseline);
  const [step, setStep] = useState<WizardStep>(initialEvent ? initialStep : 1);
  const [errors, setErrors] = useState<EventFormErrors>({});
  const [errorSteps, setErrorSteps] = useState<Set<WizardStep>>(new Set());
  const [notice, setNotice] = useState<FormNotice | null>(null);
  const [saving, setSaving] = useState(false);
  const [posterCleared, setPosterCleared] = useState(false);
  const [justPublished, setJustPublished] = useState(false);
  const [readOnlyOverride, setReadOnlyOverride] = useState(false);

  const isPublished = event?.status === "PUBLISHED";
  const hasRegistrations = event?.hasRegistrations ?? false;
  const formLocked = isPublished && hasRegistrations;
  const selectionLocked = isPublished;
  const readOnly =
    readOnlyOverride ||
    event?.status === "CANCELLED" ||
    event?.displayStatus === "ENDED";
  const currentRegistered = event?.currentRegistered ?? 0;
  const posterUrl = posterCleared ? null : (event?.posterUrl ?? null);
  const busy =
    saving ||
    createMutation.isPending ||
    updateMutation.isPending ||
    publishMutation.isPending;

  const dirtyCount = useMemo(
    () => diffEventForm(values, baseline).size,
    [values, baseline],
  );

  function handleChange<K extends EventFormKey>(
    key: K,
    value: EventFormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));

    if (key === "posterKey") setPosterCleared(value === null);

    setErrors((current) => {
      if (!current[key]) return current;

      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function applyErrors(nextErrors: EventFormErrors, targetStep?: WizardStep) {
    setErrors(nextErrors);

    const errorFieldSteps = Object.keys(nextErrors)
      .map((field) => stepForField(field))
      .filter((owner): owner is 1 | 2 | 3 => owner !== null);
    const earliest: WizardStep | null =
      errorFieldSteps.length > 0
        ? (Math.min(...errorFieldSteps) as WizardStep)
        : null;
    const fallback = targetStep ?? step;
    const stepWithError: WizardStep = targetStep ?? earliest ?? fallback;

    setErrorSteps(
      new Set<WizardStep>(
        errorFieldSteps.length > 0 ? errorFieldSteps : [stepWithError],
      ),
    );
    setStep(stepWithError);
  }

  function applyServerDetails(
    details: FieldDetail[],
    fallbackStep: WizardStep,
  ) {
    const mapped: EventFormErrors = {};

    for (const detail of details) {
      const key = rootFormKey(detail.field);

      if (key && !mapped[key]) mapped[key] = detail.message;
    }

    if (hasErrors(mapped)) {
      const stepWithError =
        firstStepForFields(details.map((detail) => detail.field)) ??
        fallbackStep;

      setErrors(mapped);
      setErrorSteps(new Set([stepWithError]));
      setStep(stepWithError);
    }
  }

  function applyServerEvent(next: OrganizerEvent) {
    const nextValues = fromOrganizerEvent(next);

    setEvent(next);
    setEventId(next.id);
    setValues(nextValues);
    setBaseline(nextValues);
    setPosterCleared(false);
  }

  function handleMutationError(error: unknown, fallbackStep: WizardStep) {
    if (!(error instanceof ApiError)) {
      setNotice({
        tone: "danger",
        text: "Terjadi kesalahan. Periksa koneksi lalu coba lagi.",
        issues: [],
      });
      return;
    }

    if (error.details.length > 0) {
      applyServerDetails(error.details, fallbackStep);
    }

    if (error.code === "QUOTA_BELOW_REGISTERED") {
      setErrors((current) => ({ ...current, maxQuota: error.message }));
      setErrorSteps(new Set([2]));
      setStep(2);
    }

    if (error.code === "FORM_LOCKED") {
      setErrorSteps(new Set([3]));
      setStep(3);
    }

    if (error.code === "EVENT_NOT_EDITABLE") {
      setReadOnlyOverride(true);
    }

    setNotice({
      tone: "danger",
      text:
        error.code === "VALIDATION_FAILED" && error.details.length > 0
          ? "Periksa kembali isian yang ditandai."
          : error.message,
      issues: error.details.map((detail) => detail.message),
    });
  }

  async function ensureDraft(): Promise<{
    id: string;
    baseline: EventFormValues;
  } | null> {
    if (eventId) return { id: eventId, baseline };

    const step1Errors = validateStep(1, values, currentRegistered);

    if (hasErrors(step1Errors)) {
      applyErrors(step1Errors, 1);
      setNotice({
        tone: "danger",
        text: "Judul wajib diisi sebelum draf dapat disimpan.",
        issues: Object.values(step1Errors).filter(
          (message): message is string => Boolean(message),
        ),
      });
      return null;
    }

    const created = await createMutation.mutateAsync(buildCreateBody(values));
    const createdValues = fromOrganizerEvent(created);

    setEvent(created);
    setEventId(created.id);
    setValues(createdValues);
    setBaseline(createdValues);
    setPosterCleared(false);
    router.replace(`/organizer/events/${created.id}/edit?step=${step}`);

    return { id: created.id, baseline: createdValues };
  }

  async function saveChanges(
    id: string,
    currentValues: EventFormValues,
    currentBaseline: EventFormValues,
  ) {
    const dirty = diffEventForm(currentValues, currentBaseline);

    if (dirty.size === 0) return;

    const updated = await updateMutation.mutateAsync({
      eventId: id,
      input: buildUpdateBody(currentValues, dirty),
    });

    applyServerEvent(updated);
  }

  async function handleSaveDraft(advance: boolean) {
    setNotice(null);
    setErrorSteps(new Set());

    const stepErrors = validateStep(step, values, currentRegistered);

    if (hasErrors(stepErrors)) {
      applyErrors(stepErrors, step);
      setNotice({
        tone: "danger",
        text: `Periksa kembali isian langkah ${step} (${STEP_LABELS[step]}).`,
        issues: Object.values(stepErrors).filter((message): message is string =>
          Boolean(message),
        ),
      });
      return;
    }

    setSaving(true);

    try {
      const draft = await ensureDraft();

      if (!draft) return;

      await saveChanges(draft.id, values, draft.baseline);

      setNotice({ tone: "success", text: "Draf tersimpan." });

      if (advance) {
        setStep((current) =>
          current === 4 ? 4 : ((current + 1) as WizardStep),
        );
      }
    } catch (error) {
      handleMutationError(error, step);
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    setNotice(null);
    setErrorSteps(new Set());

    const publishErrors = validateStep(4, values, currentRegistered);

    if (hasErrors(publishErrors)) {
      applyErrors(publishErrors);
      setNotice({
        tone: "danger",
        text: "Lengkapi data wajib sebelum menerbitkan.",
        issues: Object.values(publishErrors).filter(
          (message): message is string => Boolean(message),
        ),
      });
      return;
    }

    setSaving(true);

    try {
      const draft = await ensureDraft();

      if (!draft) return;

      await saveChanges(draft.id, values, draft.baseline);

      const published = await publishMutation.mutateAsync(draft.id);

      applyServerEvent(published);
      setJustPublished(true);
      setNotice({
        tone: "success",
        text: "Acara berhasil diterbitkan dan sudah tampil di katalog.",
      });
    } catch (error) {
      handleMutationError(error, 4);
    } finally {
      setSaving(false);
    }
  }

  const heading = initialEvent ? "Edit acara" : "Buat acara";

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
    >
      <nav aria-label="Remah roti" className="text-small text-text-muted">
        <ol className="flex flex-wrap items-center gap-[var(--space-1)]">
          <li>
            <Link href="/organizer/events" className="hover:text-primary-ink">
              Acara Saya
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-semibold text-text">
            {heading}
          </li>
        </ol>
      </nav>

      <header className="mt-[var(--space-3)] flex flex-wrap items-start justify-between gap-[var(--space-3)]">
        <div className="flex flex-col gap-[var(--space-1)]">
          <h1 className="text-h1 font-bold tracking-tight text-text">
            {heading}
          </h1>
          <p className="max-w-2xl text-body text-text-muted">
            Lengkapi detail esensial untuk mempublikasikan kegiatan Anda.
          </p>
        </div>
        <p className="text-small font-medium text-text-subtle" role="status">
          {event?.status === "DRAFT" || !event
            ? `${dirtyCount} perubahan belum disimpan`
            : `Status: ${event.status === "PUBLISHED" ? "Terbit" : "Dibatalkan"}`}
        </p>
      </header>

      <div className="mt-[var(--space-5)]">
        <WizardStepper
          current={step}
          errorSteps={errorSteps}
          onSelect={(next) => setStep(next)}
        />
      </div>

      {readOnly ? (
        <div className="mt-[var(--space-4)]">
          <Alert tone="warning" title="Acara tidak dapat diubah">
            Acara yang sudah selesai atau dibatalkan bersifat hanya baca.
          </Alert>
        </div>
      ) : null}

      {justPublished ? (
        <div className="mt-[var(--space-4)]">
          <Alert
            tone="success"
            title="Acara sudah terbit"
            action={
              <Link
                href="/organizer/events"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "sm" }),
                )}
              >
                Lihat acara saya
              </Link>
            }
          >
            Peserta sekarang dapat menemukan acara Anda di katalog.
          </Alert>
        </div>
      ) : null}

      {notice ? (
        <div className="mt-[var(--space-4)]">
          <Alert
            tone={notice.tone}
            title={notice.tone === "success" ? "Berhasil" : "Perlu tindakan"}
          >
            <span>{notice.text}</span>
            {notice.tone === "danger" && notice.issues.length > 0 ? (
              <ul className="mt-[var(--space-1)] list-disc pl-[var(--space-4)]">
                {notice.issues.map((message: string, index: number) => (
                  <li key={`${message}-${index}`}>{message}</li>
                ))}
              </ul>
            ) : null}
          </Alert>
        </div>
      ) : null}

      <div className="mt-[var(--space-5)] max-w-[840px] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-5)] shadow-sm sm:p-[var(--space-6)]">
        {step === 1 ? (
          <StepInformation
            values={values}
            errors={errors}
            onChange={handleChange}
            disabled={readOnly}
            posterUrl={posterUrl}
          />
        ) : null}

        {step === 2 ? (
          <StepSchedule
            values={values}
            errors={errors}
            onChange={handleChange}
            disabled={readOnly}
            currentRegistered={currentRegistered}
            selectionLocked={selectionLocked}
          />
        ) : null}

        {step === 3 ? (
          <StepFormBuilder
            values={values}
            errors={errors}
            onChange={handleChange}
            disabled={readOnly}
            locked={formLocked}
          />
        ) : null}

        {step === 4 ? (
          <StepReview
            values={values}
            errors={errors}
            onChange={handleChange}
            disabled={readOnly}
            posterUrl={posterUrl}
            onGoToStep={(target) => setStep(target)}
          />
        ) : null}
      </div>

      {!readOnly ? (
        <div className="mt-[var(--space-5)] flex max-w-[840px] flex-wrap items-center justify-between gap-[var(--space-2)]">
          <div className="flex flex-wrap gap-[var(--space-2)]">
            {step > 1 ? (
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  setStep((current) =>
                    current === 1 ? 1 : ((current - 1) as WizardStep),
                  )
                }
              >
                Kembali
              </Button>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-[var(--space-2)]">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              aria-busy={busy || undefined}
              onClick={() => void handleSaveDraft(false)}
            >
              {busy ? "Menyimpan…" : "Simpan draf"}
            </Button>

            {step < 4 ? (
              <Button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveDraft(true)}
              >
                Lanjut
              </Button>
            ) : (
              <Button
                type="button"
                disabled={busy || isPublished}
                onClick={() => void handlePublish()}
              >
                {publishMutation.isPending
                  ? "Menerbitkan…"
                  : isPublished
                    ? "Acara sudah terbit"
                    : "Terbitkan"}
              </Button>
            )}
          </div>
        </div>
      ) : null}

      <p className="mt-[var(--space-4)] max-w-[840px] text-small text-text-subtle">
        {WIZARD_STEPS.length} langkah. Draf hanya menyimpan isian pada langkah
        yang sedang dibuka.
      </p>
    </main>
  );
}
