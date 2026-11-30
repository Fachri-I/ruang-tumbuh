"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { LoaderCircle, X } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { useRegisterForEvent } from "../hooks";
import { cn } from "@/lib/utils";

const FORM_ID = "registration-dialog-form";

interface RegistrationDialogProps {
  event: EventDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function RegistrationDialog({
  event,
  open,
  onOpenChange,
  onSuccess,
}: RegistrationDialogProps) {
  const register = useRegisterForEvent(event.id);
  const fields: DynamicFormField[] = event.dynamicFormSchema ?? [];
  const fieldsKey = fields.map((f) => f.field).join("|");
  const hasForm = fields.length > 0;
  const isSelection = event.requiresSelection;

  const [values, setValues] = useState<DynamicFormValues>({});
  const [fieldErrors, setFieldErrors] = useState<DynamicFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: "success" | "danger";
    message: string;
  } | null>(null);

  useEffect(() => {
    setValues(emptyDynamicFormValues(fields));
    setFieldErrors({});
    setFormError(null);
    setNotice(null);
  }, [event.id, fieldsKey]);

  useEffect(() => {
    if (!open) {
      setValues(emptyDynamicFormValues(fields));
      setFieldErrors({});
      setFormError(null);
      setNotice(null);
    }
  }, [open, fieldsKey]);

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
      onSuccess?.();
      // Close dialog after short delay to show success message
      setTimeout(() => {
        onOpenChange(false);
      }, 1500);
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
        return;
      case "ALREADY_REGISTERED":
      case "REGISTRATION_REJECTED":
        setFormError(error.message);
        return;
      case "EMAIL_NOT_VERIFIED":
        setFormError(error.message);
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

  function handleClose() {
    if (!register.isPending) {
      onOpenChange(false);
    }
  }

  const categoryFromColor = `bg-[var(--color-cat-${event.category.toLowerCase()}-from)] text-white`;

  return (
    <Dialog.Root open={open} onOpenChange={handleClose}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-40 bg-text/40 transition-opacity"
          onClick={handleClose}
        />
        <Dialog.Content
          aria-modal="true"
          onEscapeKeyDown={(e) => {
            if (register.isPending) e.preventDefault();
          }}
          className={cn(
            "fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2",
            "w-[calc(100%-2*var(--space-4))] max-w-[440px]",
            "max-h-[calc(100dvh-2*var(--space-4))] overflow-y-auto",
            "rounded-[var(--radius-xl)] border border-border bg-surface p-6",
            "shadow-lg focus:outline-none"
          )}
        >
          <Dialog.Close
            className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-canvas text-text-muted hover:bg-border hover:text-text transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            onClick={handleClose}
            aria-label="Tutup dialog"
          >
            <X className="size-4" aria-hidden="true" />
          </Dialog.Close>

          <div className="space-y-6">
            {/* Header */}
            <div className="space-y-2">
              <Dialog.Title className="text-h3 font-bold text-text">
                {isSelection ? "Ajukan Pendaftaran" : "Daftar Sekarang"}
              </Dialog.Title>
              <Dialog.Description className="text-body text-text-muted">
                {isSelection
                  ? "Isi formulir berikut untuk mengajukan pendaftaran. Keputusan seleksi akan dikirim via email."
                  : hasForm
                  ? "Lengkapi formulir pendaftaran berikut."
                  : `Anda akan mendaftar ke "${event.title}".`}
              </Dialog.Description>
            </div>

            {/* Event Summary */}
            <div className="flex items-start gap-3 rounded-lg bg-canvas p-3 border border-border">
              <div
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-lg",
                  categoryFromColor,
                )}
              >
                <span
                  className="material-symbols-outlined text-[20px] select-none"
                  aria-hidden="true"
                >
                  {event.category === "SEMINAR"
                    ? "menu_book"
                    : event.category === "WORKSHOP"
                    ? "palette"
                    : event.category === "KEPANITIAAN"
                    ? "groups"
                    : "event"}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-text">{event.title}</p>
                <p className="text-small text-text-muted truncate">
                  {event.location}
                </p>
                <p className="text-small text-text-muted truncate">
                  {new Date(event.eventDate).toLocaleDateString("id-ID", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </div>
            </div>

            {/* Form */}
            {hasForm ? (
              <form
                id={FORM_ID}
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitRegistration();
                }}
                className="space-y-4"
              >
                <DynamicFormRenderer
                  fields={fields}
                  values={values}
                  errors={fieldErrors}
                  onChange={handleChange}
                  disabled={register.isPending}
                />

                {formError ? <Alert tone="warning">{formError}</Alert> : null}

                <Dialog.Close asChild>
                  <Button
                    type="submit"
                    form={FORM_ID}
                    className={cn(
                      "w-full font-h4 text-body font-semibold flex items-center justify-center",
                      "min-h-[44px] px-5 rounded-xl",
                      isSelection
                        ? `${categoryFromColor} hover:opacity-90`
                        : "bg-primary text-white hover:bg-primary-hover",
                      "shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 transition-all"
                    )}
                    disabled={register.isPending}
                    aria-busy={register.isPending}
                  >
                    {register.isPending ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="size-4 animate-spin mr-2"
                      />
                    ) : null}
                    {isSelection ? "Ajukan Pendaftaran" : "Daftar Sekarang"}
                  </Button>
                </Dialog.Close>
              </form>
            ) : (
              // Simple confirmation for events without form
              <div className="space-y-4">
                <p className="text-body text-text-muted">
                  Yakin ingin mendaftar ke acara ini?
                </p>
                <div className="flex flex-col-reverse sm:flex-row gap-3">
                  <Dialog.Close asChild>
                    <Button variant="secondary" className="w-full sm:w-auto">
                      Batal
                    </Button>
                  </Dialog.Close>
                  <Button
                    onClick={() => void submitRegistration()}
                    disabled={register.isPending}
                    aria-busy={register.isPending}
                    className={cn(
                      "w-full sm:w-auto font-h4 text-body font-semibold flex items-center justify-center",
                      "min-h-[44px] px-5 rounded-xl",
                      "bg-primary text-white hover:bg-primary-hover",
                      "shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 transition-all"
                    )}
                  >
                    {register.isPending ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="size-4 animate-spin mr-2"
                      />
                    ) : null}
                    Daftar Sekarang
                  </Button>
                </div>
              </div>
            )}

            {notice && (
              <Alert tone={notice.tone === "danger" ? "danger" : "success"}>
                {notice.message}
              </Alert>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}