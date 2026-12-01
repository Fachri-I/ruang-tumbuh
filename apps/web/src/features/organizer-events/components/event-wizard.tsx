"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  DynamicFormSchemaArray,
  eventStep1Schema,
  eventStep2Schema,
} from "@ruang-tumbuh/shared";
import type { ZodIssue } from "zod";
import { Alert } from "@/components/feedback/alert";
import { OrganizerPageHeader } from "@/components/shared/organizer-page-header";
import { Button } from "@/components/ui/button";
import { ApiError, type FieldDetail } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import type { OrganizerEvent } from "@/lib/types/contracts";
import {
  stepForField,
  type WizardStep,
} from "../field-step-map";
import {
  buildCreateBody,
  buildUpdateBody,
  diffEventForm,
  EMPTY_EVENT_FORM,
  fromOrganizerEvent,
  type EventFormKey,
  type EventFormValues,
} from "../form-values";
import { useCreateEvent, usePublishEvent, useUpdateEvent } from "../hooks";
import { StepFormBuilder } from "./step-form-builder";
import { StepInformation } from "./step-information";
import { StepReview } from "./step-review";
import { StepSchedule } from "./step-schedule";
import { WizardStepper } from "./wizard-stepper";

export interface EventWizardProps {
  /** Jika diberikan, mode edit dengan data pra-isi. */
  event?: OrganizerEvent;
  initialStep?: WizardStep;
}

interface PublishSuccessState {
  published: boolean;
  eventId: string;
}

const STEP_COUNT = 4;

/**
 * Wizard pembuatan/perubahan acara (P-13).
 * - Menggunakan Zod `eventStep1Schema` (A-25/A-27) & `eventStep2Schema` (A-27).
 * - Validasi lintas-langkah (cross-step) saat klik **Simpan** atau **Terbitkan**.
 * - `disabled` aktif saat mutasi server berjalan.
 */
export function EventWizard({ event, initialStep = 1 }: EventWizardProps) {
  const router = useRouter();
  const isEdit = Boolean(event);
  const [currentStep, setCurrentStep] = useState<WizardStep>(initialStep);
  const [errorSteps, setErrorSteps] = useState<Set<WizardStep>>(new Set());
  const [serverErrors, setServerErrors] = useState<FieldDetail[]>([]);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [publishSuccess, setPublishSuccess] = useState<PublishSuccessState | null>(null);

  /* ── Read-only state: CANCELLED or ENDED events cannot be modified ── */
  const isReadonly = event?.status === "CANCELLED" || event?.displayStatus === "ENDED";

  /* ── Published state: after successful publish in edit mode ── */
  const isPublished = isEdit && publishSuccess?.published && publishSuccess.eventId === event?.id;

  /* ── Mutasi ── */
  const createMutation = useCreateEvent();
  const updateMutation = useUpdateEvent();
  const publishMutation = usePublishEvent();

  const disabled =
    Boolean(
      createMutation.isPending ||
        updateMutation.isPending ||
        publishMutation.isPending ||
        isReadonly ||
        isPublished,
    );

  /* ── State form ── */
  const initialValues = useMemo(
    () => (event ? fromOrganizerEvent(event) : EMPTY_EVENT_FORM),
    [event],
  );

  const [values, setValues] = useState<EventFormValues>(initialValues);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(
    event?.posterUrl ?? null,
  );

  /* ── Helper ── */
  function setField<K extends EventFormKey>(key: K, value: EventFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setValidationError(null);
    setSuccessMessage(null);
  }

  function getError(key: string): string | undefined {
    // Priority: server errors > client validation errors
    return serverErrors.find((e) => e.field === key)?.message ?? validationErrors[key];
  }

  /* ── Validasi lintas-langkah (client) ── */
  function validateStep(step: WizardStep): ZodIssue[] {
    switch (step) {
      case 1:
        return eventStep1Schema.safeParse({
          title: values.title,
          category: values.category,
          location: values.location,
          description: values.description,
          posterKey: values.posterKey,
        }).error?.issues ?? [];
      case 2: {
        const issues = eventStep2Schema.safeParse({
          eventDate: values.eventDate,
          registrationDeadline: values.registrationDeadline,
          maxQuota: values.maxQuota,
          requiresSelection: values.requiresSelection,
        }).error?.issues ?? [];
        // Client-side check: quota tidak boleh di bawah currentRegistered
        if (event?.currentRegistered && Number(values.maxQuota) < event.currentRegistered) {
          issues.push({
            code: "custom",
            message: `Kuota tidak boleh di bawah jumlah pendaftar (${event.currentRegistered}).`,
            path: ["maxQuota"],
          } as ZodIssue);
        }
        return issues;
      }
      case 3:
        return (
          DynamicFormSchemaArray.safeParse(values.dynamicFormSchema)
            .error?.issues ?? []
        );
      default:
        return [];
    }
  }

  /** Validasi langkah dan simpan error ke state. Kembalikan true jika valid. */
  function validateAndStore(step: WizardStep): boolean {
    const issues = validateStep(step);
    if (issues.length > 0) {
      const stepNums = issues
        .map((issue) => stepForField(issue.path.join(".")))
        .filter((s): s is 1 | 2 | 3 => s !== null);
      const minStep = stepNums.length > 0 ? Math.min(...stepNums) : 1;
      setErrorSteps(new Set(stepNums));
      // Store field-level validation errors
      const fieldErrors: Record<string, string> = {};
      issues.forEach((issue) => {
        const field = issue.path.join(".");
        if (!fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      });
      setValidationErrors(fieldErrors);
      setCurrentStep(minStep as WizardStep);
      return false;
    }
    setErrorSteps(new Set());
    setValidationErrors({});
    return true;
  }

  function validateAllSteps(): ZodIssue[] {
    const issues: ZodIssue[] = [];
    for (let s = 1; s <= STEP_COUNT; s++) {
      issues.push(...validateStep(s as WizardStep));
    }
    return issues;
  }

  /* ── Navigasi ── */
  function goToStep(step: WizardStep) {
    if (!validateAndStore(currentStep)) return;
    setValidationError(null);
    setSuccessMessage(null);
    setCurrentStep(step);
  }

  function handleNext() {
    if (!validateAndStore(currentStep)) return;
    setValidationError(null);
    setSuccessMessage(null);
    if (currentStep < STEP_COUNT) setCurrentStep((prev) => (prev + 1) as WizardStep);
  }

  function handleBack() {
    if (currentStep > 1) {
      setValidationError(null);
      setSuccessMessage(null);
      setValidationErrors({});
      setCurrentStep((prev) => (prev - 1) as WizardStep);
    }
  }

  /* ── Submit ── */
  async function handleSubmit(shouldPublish = false) {
    const allIssues = validateAllSteps();
    if (allIssues.length > 0) {
      const stepNums = allIssues
        .map((issue) => stepForField(issue.path.join(".")))
        .filter((s): s is 1 | 2 | 3 => s !== null);
      const minStep = stepNums.length > 0 ? Math.min(...stepNums) : 1;
      setErrorSteps(new Set(stepNums));
      // Store field-level validation errors
      const fieldErrors: Record<string, string> = {};
      allIssues.forEach((issue) => {
        const field = issue.path.join(".");
        if (!fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      });
      setValidationErrors(fieldErrors);
      setCurrentStep(minStep as WizardStep);
      setValidationError("Lengkapi data wajib sebelum menerbitkan.");
      return;
    }

    setErrorSteps(new Set());
    setServerErrors([]);
    setValidationErrors({});
    setValidationError(null);
    setSuccessMessage(null);

    try {
      if (isEdit && event) {
        // Always call update API on explicit save/publish from step 4
        // to trigger server-side validation (e.g., FORM_LOCKED, QUOTA_BELOW_REGISTERED)
        const changedKeys = diffEventForm(initialValues, values);
        await updateMutation.mutateAsync({
          eventId: event.id,
          input: buildUpdateBody(values, changedKeys),
        });
      } else {
        const result = await createMutation.mutateAsync(buildCreateBody(values));
        if (shouldPublish && result) {
          await publishMutation.mutateAsync(result.id);
          setSuccessMessage("Acara berhasil diterbitkan dan sudah tampil di katalog.");
          // Give time for the message to be visible before navigation
          setTimeout(() => {
            router.push("/organizer/events");
          }, 1000);
          return;
        }
      }

      if (!isEdit && !shouldPublish) {
        // Create mode: save draft - show success message before navigation
        setSuccessMessage("Draf tersimpan.");
        // Give time for the message to be visible before navigation
        setTimeout(() => {
          router.push("/organizer/events");
        }, 1000);
        return;
      }

      if (isEdit && !shouldPublish) {
        // Edit mode: save draft - show success message
        setSuccessMessage("Draf tersimpan.");
        return;
      }

      if (isEdit && shouldPublish) {
        await publishMutation.mutateAsync(event!.id);
        // In edit mode, don't navigate - show "Acara sudah terbit" state
        setPublishSuccess({ published: true, eventId: event!.id });
        setSuccessMessage("Acara berhasil diterbitkan dan sudah tampil di katalog.");
        return;
      }
    } catch (err) {
      if (err instanceof ApiError) {
        // Handle 422 validation errors with field details
        if (err.status === 422 && err.details) {
          setServerErrors(err.details);
          setValidationErrors({});
          const stepNums = err.details
            .map((detail) => stepForField(detail.field))
            .filter((s): s is 1 | 2 | 3 => s !== null);
          const minStep = stepNums.length > 0 ? Math.min(...stepNums) : 1;
          setErrorSteps(new Set(stepNums));
          setCurrentStep(minStep as WizardStep);
        }
        // Handle 409 conflict errors (QUOTA_EXCEEDED, QUOTA_BELOW_REGISTERED, FIELD_LOCKED, FORM_LOCKED, EVENT_CONFLICT)
        else if (err.status === 409) {
          setServerErrors([{ field: "form", message: err.message }]);
          setValidationErrors({});
          // Navigate to relevant step based on error code
          // FIELD_LOCKED (requiresSelection) is on step 2, FORM_LOCKED (dynamicFormSchema) is on step 3
          const stepMap: Record<string, WizardStep> = {
            QUOTA_EXCEEDED: 2,
            QUOTA_BELOW_REGISTERED: 2,
            FIELD_LOCKED: 2,
            FORM_LOCKED: 3,
            EVENT_CONFLICT: 1,
          };
          const targetStep = stepMap[err.code] ?? 1;
          setErrorSteps(new Set([targetStep]));
          setCurrentStep(targetStep);
        }
      } else {
        // Network errors or other non-ApiError exceptions
        setServerErrors([
          { field: "form", message: "Terjadi kesalahan. Periksa koneksi lalu coba lagi." },
        ]);
        setValidationErrors({});
        setErrorSteps(new Set([currentStep]));
      }
      // Error is handled via UI state (serverErrors alert), do not re-throw
    }
  }

  /* ── Poster preview ── */
  const posterUrl =
    posterPreviewUrl ??
    (values.posterKey && event?.posterUrl ? event.posterUrl : null);

  /* ── Stepper variant: horizontal for step 1, grid for steps 2-4 ── */
  const stepperVariant = currentStep === 1 ? "horizontal" : "grid";

  /* ── Container max-width per step ── */
  const getContainerClass = () => {
    switch (currentStep) {
      case 1:
        return "max-w-3xl";
      case 2:
      case 3:
        return "max-w-[860px]";
      case 4:
        return "max-w-5xl";
      default:
        return "max-w-3xl";
    }
  };

  return (
    <main className="min-h-screen bg-surface-container-lowest flex flex-col">
      {/* Header */}
      <div className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] pt-0 md:pt-[var(--space-8)]">
        <OrganizerPageHeader
          title={isEdit ? "Edit acara" : "Buat acara"}
          subtitle={
            isEdit
              ? "Perbarui detail acara Anda"
              : "Isi 4 langkah untuk mempublikasikan acara"
          }
          leading={
            <Link
              href="/organizer/events"
              aria-label="Kembali ke Acara saya"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </Link>
          }
        />
      </div>

      {/* Stepper */}
      <div className="border-b border-border bg-surface">
        <div className="mx-auto w-full max-w-7xl px-[var(--gutter)] py-[var(--space-4)]">
          <WizardStepper
            current={currentStep}
            errorSteps={errorSteps}
            onSelect={goToStep}
            variant={stepperVariant}
          />
        </div>
      </div>

      {/* Form Content */}
      <div className="flex-1 flex items-start justify-center px-[var(--gutter)] pt-[var(--space-6)] pb-20 md:pb-28">
        <div className={cn("w-full", getContainerClass())}>
          {/* Read-only alert for CANCELLED/ENDED events */}
          {isReadonly && (
            <Alert tone="danger" title="Acara tidak dapat diubah" className="mb-[var(--space-4)]">
              <p className="font-body text-body">
                Acara ini berstatus{" "}
                <strong>{event?.displayStatus === "ENDED" ? "Selesai" : "Dibatalkan"}</strong>
                {" dan tidak dapat diedit."}
              </p>
            </Alert>
          )}

          {/* Server error alert - shown at top for visibility */}
          {serverErrors.length > 0 && (
            <Alert tone="danger" title="Terdapat kesalahan pada form" className="mb-[var(--space-4)]">
              <div className="flex flex-col gap-1 mt-2">
                {serverErrors.map((err, idx) => (
                  <div key={idx} className="font-small text-small text-danger-ink flex items-start gap-2">
                    <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">error</span>
                    <span>{err.message}</span>
                  </div>
                ))}
              </div>
            </Alert>
          )}

          {/* Validation error alert (cross-step validation) */}
          {validationError && (
            <Alert tone="danger" title="Validasi gagal" className="mb-[var(--space-4)]">
              <p className="font-body text-body">{validationError}</p>
            </Alert>
          )}

          {/* Success message alert */}
          {successMessage && (
            <Alert tone="success" title="Berhasil" className="mb-[var(--space-4)]">
              <p className="font-body text-body">{successMessage}</p>
            </Alert>
          )}

          {currentStep === 1 && (
            <StepInformation
              values={values}
              errors={{
                title: getError("title"),
                category: getError("category"),
                location: getError("location"),
                description: getError("description"),
              }}
              onChange={setField}
              disabled={disabled}
              posterUrl={posterUrl}
              onPosterChange={(_key, preview) => {
                setPosterPreviewUrl(preview ?? null);
              }}
            />
          )}

          {currentStep === 2 && (
            <StepSchedule
              values={values}
              errors={{
                eventDate: getError("eventDate"),
                registrationDeadline: getError("registrationDeadline"),
                maxQuota: getError("maxQuota"),
              }}
              onChange={setField}
              disabled={disabled}
              currentRegistered={event?.currentRegistered ?? 0}
              selectionLocked={event?.status === "PUBLISHED"}
              hasRegistrations={event?.hasRegistrations ?? false}
            />
          )}

          {currentStep === 3 && (
            <StepFormBuilder
              values={values}
              errors={{
                dynamicFormSchema: getError("dynamicFormSchema"),
              }}
              onChange={setField}
              disabled={disabled}
              locked={
                event?.status === "PUBLISHED" && (event?.currentRegistered ?? 0) > 0
              }
            />
          )}

          {currentStep === 4 && (
            <StepReview
              values={values}
              errors={{
                eventDate: getError("eventDate"),
                registrationDeadline: getError("registrationDeadline"),
                maxQuota: getError("maxQuota"),
              }}
              onChange={setField}
              disabled={disabled}
              posterUrl={posterUrl}
              onGoToStep={goToStep}
            />
          )}

          {/* Actions */}
          {!isReadonly && (
            <div className="mt-8 pt-6 pb-6 mb-8 border-t border-border">
              {currentStep < STEP_COUNT ? (
                <div
                  className={cn(
                    "grid gap-3 w-full sm:flex sm:items-center sm:justify-between",
                    currentStep > 1 ? "grid-cols-2" : "grid-cols-1",
                  )}
                >
                  {currentStep > 1 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleBack}
                      disabled={disabled}
                      className="h-11 w-full sm:w-auto justify-center"
                    >
                      <span className="material-symbols-outlined text-[18px] mr-1">
                        arrow_back
                      </span>
                      Kembali
                    </Button>
                  ) : (
                    <span className="hidden sm:block" />
                  )}

                  <Button
                    type="button"
                    onClick={handleNext}
                    disabled={disabled}
                    className="h-11 w-full sm:w-auto justify-center"
                  >
                    Selanjutnya
                    <span className="material-symbols-outlined text-[18px] ml-1">
                      arrow_forward
                    </span>
                  </Button>
                </div>
              ) : isPublished ? (
                <div className="grid grid-cols-2 gap-3 w-full sm:flex sm:items-center sm:justify-between">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleBack}
                    disabled={disabled}
                    className="h-11 w-full sm:w-auto justify-center"
                  >
                    <span className="material-symbols-outlined text-[18px] mr-1">
                      arrow_back
                    </span>
                    Kembali
                  </Button>
                  <Button
                    type="button"
                    disabled
                    className="h-11 w-full sm:w-auto justify-center"
                    aria-label="Acara sudah terbit"
                  >
                    <span className="material-symbols-outlined text-[18px] mr-1">
                      publish
                    </span>
                    Acara sudah terbit
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 w-full sm:flex sm:items-center sm:justify-between">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleBack}
                    disabled={disabled}
                    className="h-11 w-full sm:w-auto justify-center order-2 sm:order-1"
                  >
                    <span className="material-symbols-outlined text-[18px] mr-1">
                      arrow_back
                    </span>
                    Kembali
                  </Button>

                  <div className="contents sm:flex sm:items-center sm:gap-3 sm:ml-auto sm:order-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => handleSubmit(false)}
                      disabled={disabled}
                      className="h-11 w-full sm:w-auto justify-center order-3 sm:order-1"
                    >
                      Simpan Draf
                    </Button>
                    <Button
                      type="button"
                      onClick={() => handleSubmit(true)}
                      disabled={disabled}
                      className="col-span-2 h-11 w-full sm:w-auto justify-center order-1 sm:order-2"
                    >
                      <span className="material-symbols-outlined text-[18px] mr-1">
                        publish
                      </span>
                      Terbitkan
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}