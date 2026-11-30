"use client";

import type {
  DynamicFormField,
  DynamicFormResponses,
} from "@ruang-tumbuh/shared";
import { Eye, EyeOff, TriangleExclamationPoint } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Nilai kontrol saat diketik; `number` disimpan sebagai teks. */
export type DynamicFormValues = Record<string, string | boolean>;

export type DynamicFormErrors = Record<string, string | undefined>;

/** Nilai awal semua kontrol: teks kosong, checkbox tidak dicentang. */
export function emptyDynamicFormValues(
  fields: DynamicFormField[],
): DynamicFormValues {
  return Object.fromEntries(
    fields.map((field) => [
      field.field,
      field.type === "checkbox" ? false : "",
    ]),
  );
}

/**
 * Mengubah nilai kontrol menjadi amplop jawaban A-15. String kosong menjadi
 * `null` (field opsional) agar `buildResponsesSchema` yang memutuskan wajib
 * atau tidak; angka dikonversi dengan semantik `valueAsNumber`.
 */
export function toDynamicFormResponses(
  fields: DynamicFormField[],
  values: DynamicFormValues,
): DynamicFormResponses {
  const responses: DynamicFormResponses = {};

  for (const field of fields) {
    const value = values[field.field];

    if (field.type === "checkbox") {
      responses[field.field] = value === true;
      continue;
    }

    const text = typeof value === "string" ? value : "";

    if (field.type === "number") {
      responses[field.field] = text.trim() === "" ? null : Number(text);
      continue;
    }

    responses[field.field] = text === "" ? null : text;
  }

  return responses;
}

export interface DynamicFormRendererProps {
  fields: DynamicFormField[];
  values: DynamicFormValues;
  errors?: DynamicFormErrors;
  onChange: (field: string, value: string | boolean) => void;
  disabled?: boolean;
  /** Awalan `id` kontrol agar unik bila renderer dipakai lebih dari sekali. */
  idPrefix?: string;
  className?: string;
}

const CONTROL_CLASS = [
  "w-full rounded-[var(--radius-lg)] border bg-surface px-[var(--space-3)] text-body text-text",
  "placeholder:text-text-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary",
  "disabled:cursor-not-allowed disabled:bg-canvas disabled:text-text-subtle",
].join(" ");

const TEXTAREA_LIMIT = 2000;
const COUNTER_THRESHOLD = 1800;

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p
      id={id}
      className="flex items-center gap-[var(--space-1)] text-small text-danger-ink"
    >
      <TriangleExclamationPoint
        aria-hidden="true"
        className="size-4 shrink-0"
      />
      {message}
    </p>
  );
}

/**
 * Renderer form dinamis P-02 (FRONTEND 8.2) untuk lima jenis field kontrak:
 * `text`, `textarea`, `number`, `dropdown`, dan `checkbox`. Setiap kontrol
 * punya label terhubung, `aria-invalid`, dan `aria-describedby` ke pesan galat
 * (UIUX 7). Validasi memakai `buildResponsesSchema` dari `packages/shared`.
 */
export function DynamicFormRenderer({
  fields,
  values,
  errors = {},
  onChange,
  disabled,
  idPrefix = "registration",
  className,
}: DynamicFormRendererProps) {
  // Track revealed state for password fields
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});

  return (
    <div className={cn("flex flex-col gap-[var(--space-4)]", className)}>
      {fields.map((field, index) => {
        const inputId = `${idPrefix}-${field.field}-${index}`;
        const fieldKey = `${field.field}-${index}`;
        const revealed = revealedPasswords[fieldKey] ?? false;
        const setRevealed = (next: boolean) =>
          setRevealedPasswords((prev) => ({ ...prev, [fieldKey]: next }));
        const error = errors[field.field];
        const errorId = error ? `${inputId}-error` : undefined;
        const counterId =
          field.type === "textarea" ? `${inputId}-counter` : undefined;
        const describedBy =
          [counterId, errorId].filter(Boolean).join(" ") || undefined;
        const value = values[field.field];

        if (field.type === "checkbox") {
          return (
            <div
              key={`${field.field}-${index}`}
              className="flex flex-col gap-[var(--space-1)]"
            >
              <label
                htmlFor={inputId}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-[var(--space-3)] rounded-[var(--radius-lg)] border px-[var(--space-3)] py-[var(--space-2)]",
                  error ? "border-danger-ink" : "border-border-strong",
                  disabled && "cursor-not-allowed bg-canvas",
                )}
              >
                <input
                  id={inputId}
                  type="checkbox"
                  checked={value === true}
                  onChange={(event) =>
                    onChange(field.field, event.target.checked)
                  }
                  disabled={disabled}
                  required={field.required}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={describedBy}
                  className="size-5 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                />
                <span className="text-label font-semibold text-text">
                  {field.label}
                  {field.required ? (
                    <span aria-hidden="true" className="ml-1 text-danger-ink">
                      *
                    </span>
                  ) : null}
                </span>
              </label>
              {error ? <FieldError id={errorId!} message={error} /> : null}
            </div>
          );
        }

        return (
          <div key={`${field.field}-${index}`} className="flex flex-col gap-[var(--space-1)]">
            <label
              htmlFor={inputId}
              className="text-label font-semibold text-text"
            >
              {field.label}
              {field.required ? (
                <span aria-hidden="true" className="ml-1 text-danger-ink">
                  *
                </span>
              ) : null}
            </label>

            {field.type === "textarea" ? (
              <textarea
                id={inputId}
                rows={3}
                value={typeof value === "string" ? value : ""}
                onChange={(event) => onChange(field.field, event.target.value)}
                disabled={disabled}
                required={field.required}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                className={cn(
                  CONTROL_CLASS,
                  "min-h-24 py-[var(--space-2)]",
                  error ? "border-danger-ink" : "border-border-strong",
                )}
              />
            ) : field.type === "dropdown" ? (
              <select
                id={inputId}
                value={typeof value === "string" ? value : ""}
                onChange={(event) => onChange(field.field, event.target.value)}
                disabled={disabled}
                required={field.required}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                className={cn(
                  CONTROL_CLASS,
                  "h-11",
                  error ? "border-danger-ink" : "border-border-strong",
                )}
              >
                <option value="">Pilih…</option>
                {(field.options ?? []).map((option, optIndex) => (
                  <option key={`${option}-${optIndex}`} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : field.type === "password" ? (
              <div className="relative">
                <input
                  id={inputId}
                  type={revealed ? "text" : "password"}
                  value={typeof value === "string" ? value : ""}
                  onChange={(event) => onChange(field.field, event.target.value)}
                  disabled={disabled}
                  required={field.required}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={describedBy}
                  className={cn(
                    CONTROL_CLASS,
                    "h-11 pr-12",
                    error ? "border-danger-ink" : "border-border-strong",
                  )}
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-subtle hover:text-text focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded"
                  onClick={() => setRevealed(!revealed)}
                  aria-label={revealed ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  aria-pressed={revealed}
                >
                  {revealed ? (
                    <EyeOff className="size-5" aria-hidden="true" />
                  ) : (
                    <Eye className="size-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            ) : (
              <input
                id={inputId}
                type={field.type === "number" ? "number" : "text"}
                inputMode={field.type === "number" ? "decimal" : undefined}
                value={typeof value === "string" ? value : ""}
                onChange={(event) => onChange(field.field, event.target.value)}
                disabled={disabled}
                required={field.required}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                className={cn(
                  CONTROL_CLASS,
                  "h-11",
                  error ? "border-danger-ink" : "border-border-strong",
                )}
              />
            )}

            {counterId &&
            typeof value === "string" &&
            value.length >= COUNTER_THRESHOLD ? (
              <p id={counterId} className="text-small text-text-subtle">
                {value.length.toLocaleString("id-ID")} /{" "}
                {TEXTAREA_LIMIT.toLocaleString("id-ID")} karakter
              </p>
            ) : null}

            {error ? <FieldError id={errorId!} message={error} /> : null}
          </div>
        );
      })}
    </div>
  );
}
