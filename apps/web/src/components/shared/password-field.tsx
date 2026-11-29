"use client";

import {
  CircleCheck,
  CircleDashed,
  Eye,
  EyeOff,
  TriangleExclamationPoint,
} from "lucide-react";
import {
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { cn } from "@/lib/utils";

export interface PasswordCriterion {
  key: "length" | "uppercase" | "number" | "symbol";
  label: string;
  test: (value: string) => boolean;
}

/**
 * Kriteria kata sandi DESIGN_PLAN 3.8.1 (kebijakan F-05): 8 sampai 128
 * karakter, huruf besar, angka, dan karakter khusus.
 */
export const PASSWORD_CRITERIA: readonly PasswordCriterion[] = [
  {
    key: "length",
    label: "Minimal 8 karakter",
    test: (value) => value.length >= 8 && value.length <= 128,
  },
  {
    key: "uppercase",
    label: "Mengandung huruf besar",
    test: (value) => /[A-Z]/.test(value),
  },
  {
    key: "number",
    label: "Mengandung angka",
    test: (value) => /\d/.test(value),
  },
  {
    key: "symbol",
    label: "Mengandung karakter khusus",
    test: (value) => /[^A-Za-z0-9]/.test(value),
  },
];

export function metPasswordCriteria(
  value: string,
): Record<PasswordCriterion["key"], boolean> {
  return PASSWORD_CRITERIA.reduce(
    (result, criterion) => {
      result[criterion.key] = criterion.test(value);

      return result;
    },
    {} as Record<PasswordCriterion["key"], boolean>,
  );
}

export interface PasswordFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "id"
> {
  name: string;
  label: string;
  id?: string;
  /** Tampilkan daftar kriteria yang menyala saat terpenuhi (P-03, P-07). */
  showCriteria?: boolean;
  hint?: string;
  error?: string;
  /** Konten tambahan di bawah input, misalnya tautan lupa kata sandi. */
  footer?: ReactNode;
  /** Diteruskan dari `register()` React Hook Form. */
  ref?: Ref<HTMLInputElement>;
  /** Kelas CSS kustom untuk element <input>. */
  inputClassName?: string;
}

/**
 * Input kata sandi UIUX 4: label selalu terlihat, ikon mata ber-`aria-label`,
 * dan pesan galat terhubung lewat `aria-describedby`/`aria-invalid`.
 */
export function PasswordField({
  name,
  label,
  id,
  showCriteria = false,
  hint,
  error,
  footer,
  className,
  inputClassName,
  value,
  onChange,
  ref,
  ...props
}: PasswordFieldProps) {
  const generatedId = useId();
  const inputId = id ?? `${name}-${generatedId.replace(/:/g, "")}`;
  const [revealed, setRevealed] = useState(false);
  const [uncontrolledValue, setUncontrolledValue] = useState("");

  const controlled = value !== undefined;
  const currentValue = controlled ? String(value ?? "") : uncontrolledValue;
  const criteria = metPasswordCriteria(currentValue);

  const hintId = hint ? `${inputId}-hint` : undefined;
  const criteriaId = showCriteria ? `${inputId}-criteria` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, criteriaId, errorId].filter(Boolean).join(" ");

  return (
    <div className={cn("flex flex-col gap-[var(--space-1)]", className)}>
      <label htmlFor={inputId} className="text-label font-semibold text-text">
        {label}
      </label>

      <div className="relative">
        <input
          {...props}
          ref={ref}
          id={inputId}
          name={name}
          type={revealed ? "text" : "password"}
          {...(controlled ? { value } : {})}
          onChange={(event) => {
            if (!controlled) setUncontrolledValue(event.target.value);
            onChange?.(event);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            "h-11 w-full rounded-[var(--radius-lg)] border bg-surface px-[var(--space-3)] pr-12 text-body text-text placeholder:text-text-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary",
            error ? "border-danger-ink" : "border-border-strong",
            inputClassName,
          )}
        />
        <button
          type="button"
          onClick={() => setRevealed((current) => !current)}
          aria-label={
            revealed ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
          }
          aria-pressed={revealed}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-[var(--radius-lg)] text-text-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {revealed ? (
            <EyeOff aria-hidden="true" className="size-4" />
          ) : (
            <Eye aria-hidden="true" className="size-4" />
          )}
        </button>
      </div>

      {hint ? (
        <p id={hintId} className="text-small text-text-subtle">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p
          id={errorId}
          className="flex items-center gap-[var(--space-1)] text-small text-danger-ink"
        >
          <TriangleExclamationPoint
            aria-hidden="true"
            className="size-4 shrink-0"
          />
          {error}
        </p>
      ) : null}

      {showCriteria ? (
        <ul
          id={criteriaId}
          className="mt-[var(--space-1)] grid gap-[var(--space-1)] sm:grid-cols-2"
        >
          {PASSWORD_CRITERIA.map((criterion) => {
            const met = criteria[criterion.key];

            return (
              <li
                key={criterion.key}
                className={cn(
                  "flex items-center gap-[var(--space-1)] text-small",
                  met ? "text-success-ink" : "text-text-subtle",
                )}
              >
                {met ? (
                  <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
                ) : (
                  <CircleDashed
                    aria-hidden="true"
                    className="size-4 shrink-0"
                  />
                )}
                <span>{criterion.label}</span>
                <span className="sr-only">
                  {met ? " (terpenuhi)" : " (belum terpenuhi)"}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}

      {footer}
    </div>
  );
}
