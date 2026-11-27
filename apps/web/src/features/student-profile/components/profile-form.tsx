"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  UpdateStudentProfileRequestSchema,
  type UpdateStudentProfileRequest,
} from "@ruang-tumbuh/shared";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import type { StudentProfile } from "@/lib/types/contracts";
import { TextField } from "@/features/auth/components/text-field";
import { useUpdateStudentProfile } from "../hooks";

type ProfileFormValues = z.input<typeof UpdateStudentProfileRequestSchema>;

const SAVED_MESSAGE = "Data diri tersimpan.";

/**
 * Kartu "Data diri" P-10 (F-16): nama dan NIM dapat diubah, email hanya baca
 * beserta lencana verifikasi. Nama kosong ditolak skema bersama sebelum
 * dikirim (UIUX P-10 "nama kosong").
 */
export function ProfileForm({ profile }: { profile: StudentProfile }) {
  const mutation = useUpdateStudentProfile();
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues, unknown, UpdateStudentProfileRequest>({
    resolver: zodResolver(UpdateStudentProfileRequestSchema),
    mode: "onBlur",
    defaultValues: {
      fullName: profile.fullName,
      nim: profile.nim ?? "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setNotice(null);
    setFormError(null);

    try {
      const updated = await mutation.mutateAsync({
        fullName: values.fullName,
        nim: values.nim ?? null,
      });

      reset({ fullName: updated.fullName, nim: updated.nim ?? "" });
      setNotice(SAVED_MESSAGE);
    } catch (error) {
      applyServerErrors(error, setError, setFormError);
    }
  });

  return (
    <section
      aria-labelledby="profile-data-heading"
      className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
    >
      <h2
        id="profile-data-heading"
        className="text-h3 font-bold tracking-tight text-text"
      >
        Data diri
      </h2>

      <form
        noValidate
        onSubmit={onSubmit}
        className="mt-[var(--space-4)] flex flex-col gap-[var(--space-4)]"
      >
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {formError ? <Alert tone="warning">{formError}</Alert> : null}

        <TextField
          id="profile-full-name"
          label="Nama lengkap"
          autoComplete="name"
          error={errors.fullName?.message}
          {...register("fullName")}
        />

        <TextField
          id="profile-nim"
          label="NIM (opsional)"
          inputMode="numeric"
          hint="Kosongkan bila tidak ingin menampilkan NIM."
          error={errors.nim?.message}
          {...register("nim")}
        />

        <div className="flex flex-col gap-[var(--space-2)]">
          <TextField
            id="profile-email"
            label="Email"
            type="email"
            readOnly
            value={profile.email}
            className="bg-canvas text-text-muted"
          />
          <p>
            <span
              className={
                profile.emailVerifiedAt
                  ? "inline-flex items-center rounded-[var(--radius-full)] border border-success-border bg-success-bg px-[var(--space-2)] py-0.5 text-label font-semibold text-success-ink"
                  : "inline-flex items-center rounded-[var(--radius-full)] border border-warning-border bg-warning-bg px-[var(--space-2)] py-0.5 text-label font-semibold text-warning-ink"
              }
            >
              {profile.emailVerifiedAt
                ? "Terverifikasi"
                : "Belum terverifikasi"}
            </span>
          </p>
        </div>

        <Button
          type="submit"
          className="self-start"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          Simpan
        </Button>
      </form>
    </section>
  );
}
