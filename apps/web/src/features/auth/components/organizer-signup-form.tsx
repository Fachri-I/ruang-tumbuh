"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  OrganizerSignupFormSchema,
  type OrganizerSignupForm as OrganizerSignupValues,
} from "@ruang-tumbuh/shared";
import {
  LoaderCircle,
  ChevronRight,
  ChevronLeft,
  Upload,
  Eye,
  FileText,
  Trash2,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import { useSignupOrganizer } from "../hooks";

/**
 * Batas unggah berkas (DESIGN_PLAN F-07, security.md S-21).
 * - Maks 5 MB per berkas
 * - Maks 25 MB total
 * - Maks 10 berkas
 * - Format: PDF, PNG, JPG
 */
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_TOTAL_SIZE = 25 * 1024 * 1024; // 25 MB
const MAX_FILE_COUNT = 10;
const ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg"];
const ALLOWED_EXTENSIONS = ["pdf", "png", "jpg", "jpeg"];

const DOC_CATEGORIES = [
  "SK Kepengurusan / Rektorat",
  "Surat Rekomendasi Dekanat",
  "Dokumentasi Struktur Organisasi",
  "Portofolio Kegiatan",
] as const;

const DOC_LEVELS = [
  "Dokumen Wajib (Utama)",
  "Dokumen Pendukung",
  "Opsional",
] as const;

interface UploadedFile {
  file: File;
  category: string;
  level: string;
  id: string;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }
  return Math.max(1, Math.round(bytes / 1024)) + " KB";
}

function getFileIcon(mimeType: string) {
  if (mimeType === "application/pdf") return FileText;
  return FileText; // Default for images too
}

/**
 * Form signup penyelenggara (P-03) - design-stitch exact match.
 * Step 1: Data Organisasi (Nama, Jenis, Email, Nomor Kontak, Kampus Sasaran, Kata Sandi, Konfirmasi)
 * Step 2: Verifikasi & Berkas Legalitas (Kategori, Tingkat, Dropzone, List, Catatan, Checkbox, Kirim)
 */
export function OrganizerSignupForm() {
  const router = useRouter();
  const mutation = useSignupOrganizer();
  const [formError, setFormError] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileInfo, setFileInfo] = useState<string | null>(null);
  const [agreeDocs, setAgreeDocs] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<OrganizerSignupValues>({
    resolver: zodResolver(OrganizerSignupFormSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
      email: "",
      password: "",
      passwordConfirm: "",
    },
  });

  const watchedValues = watch();

  // Step 1 validation
  const validateStep1 = useCallback((): string | null => {
    const name = watchedValues.name?.trim();
    const email = watchedValues.email?.trim().toLowerCase();
    const password = watchedValues.password;
    const passwordConfirm = watchedValues.passwordConfirm;

    if (!name || !email || !password || !passwordConfirm) {
      return "Lengkapi semua isian yang wajib.";
    }

    // Email format validation
    const at = email.indexOf("@");
    if (at <= 0 || at !== email.lastIndexOf("@") || email.indexOf(" ") !== -1) {
      return "Format email tidak valid.";
    }
    const domain = email.substring(at + 1);
    if (domain.indexOf(".") <= 0 || domain.charAt(domain.length - 1) === ".") {
      return "Format email tidak valid.";
    }

    // Block public email domains
    const blockedDomains = [
      "gmail.com",
      "yahoo.com",
      "yahoo.co.id",
      "outlook.com",
      "hotmail.com",
      "icloud.com",
      "live.com",
    ];
    if (blockedDomains.includes(domain)) {
      return "Gunakan email resmi instansi, bukan email pribadi.";
    }

    if (password.length < 8) {
      return "Kata sandi minimal 8 karakter.";
    }
    if (password !== passwordConfirm) {
      return "Konfirmasi kata sandi tidak sama.";
    }

    return null;
  }, [watchedValues]);

  const handleNext = () => {
    const error = validateStep1();
    if (error) {
      setFormError(error);
      return;
    }
    setFormError(null);
    setStep(2);
  };

  const handleBack = () => {
    setStep(1);
    setFileError(null);
    setFileInfo(null);
  };

  // File handling
  const addFiles = useCallback((fileList: FileList) => {
    setFileError(null);
    setFileInfo(null);

    const currentTotal = uploadedFiles.reduce((sum, f) => sum + f.file.size, 0);
    const rejected: string[] = [];

    Array.from(fileList).forEach((file) => {
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      const mimeBad = !ALLOWED_TYPES.includes(file.type);

      if (!ALLOWED_EXTENSIONS.includes(ext) || mimeBad) {
        rejected.push(`${file.name} (format tidak didukung)`);
      } else if (file.size > MAX_FILE_SIZE) {
        rejected.push(`${file.name} (lebih dari 5 MB)`);
      } else if (file.size === 0) {
        rejected.push(`${file.name} (berkas kosong)`);
      } else if (currentTotal + file.size > MAX_TOTAL_SIZE) {
        rejected.push(`${file.name} (melebihi total 25 MB)`);
      } else if (uploadedFiles.length >= MAX_FILE_COUNT) {
        rejected.push(`${file.name} (maksimal 10 berkas)`);
      } else {
        setUploadedFiles((prev) => [
          ...prev,
          {
            file,
            category: DOC_CATEGORIES[0],
            level: DOC_LEVELS[0],
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          },
        ]);
        currentTotal + file.size;
      }
    });

    if (rejected.length > 0) {
      setFileError(`Tidak dapat ditambahkan: ${rejected.join("; ")}.`);
    } else {
      setFileInfo("Berkas berhasil ditambahkan.");
    }
  }, [uploadedFiles]);

  const removeFile = (id: string) => {
    setUploadedFiles((prev) => prev.filter((f) => f.id !== id));
    setFileError(null);
    setFileInfo(null);
  };

  const totalSize = uploadedFiles.reduce((sum, f) => sum + f.file.size, 0);
  const hasSKKepengurusan = uploadedFiles.some(
    (f) => f.category === "SK Kepengurusan / Rektorat"
  );

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setFileError(null);

    // Validate files
    if (!hasSKKepengurusan) {
      setFileError("Unggah minimal satu berkas SK Kepengurusan / Rektorat.");
      return;
    }
    if (!agreeDocs) {
      setFileError("Centang pernyataan keabsahan dokumen terlebih dahulu.");
      return;
    }

    try {
      const result = await mutation.mutateAsync({
        name: values.name,
        email: values.email,
        password: values.password,
      });

      // Note: File upload would be handled separately via presigned URLs
      // For now, navigate to verification page
      router.push(`/verify-email?email=${encodeURIComponent(result.email)}`);
    } catch (error) {
      applyServerErrors(error, setError, setFormError);
    }
  });

  const organizerTypes = [
    "Himpunan Mahasiswa",
    "BEM / DPM",
    "UKM",
    "Fakultas / Universitas",
    "Komunitas / Lembaga",
  ];

  const targetCampuses = [
    "Semua kampus",
    "Universitas Islam Negeri Walisongo",
    "Universitas Diponegoro",
  ];

  // Render Step 1: Data Organisasi
  if (step === 1) {
    return (
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-[18px]">
        {formError ? <Alert tone="danger">{formError}</Alert> : null}

        {/* Step indicator */}
        <div className="flex flex-col gap-[12px] mb-[28px]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-[8px]">
              <CheckCircle2 className="size-4 text-[#2563EB]" aria-hidden="true" />
              <span className="font-semibold text-[#0F172A]">Langkah 2 dari 2</span>
            </div>
            <span className="text-[#64748B] font-medium">Verifikasi & Berkas Legalitas</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-[8px]">
              <span className="size-4 rounded-full border-2 border-[#2563EB] text-[#2563EB] flex items-center justify-center text-[10px] font-bold">
                1
              </span>
              <span className="text-[#0F172A] font-medium">Data Organisasi</span>
            </div>
            <span className="text-[#2563EB] font-semibold">Berkas Pendukung</span>
          </div>
        </div>

        <div className="text-[12.5px] font-bold tracking-[0.1em] uppercase text-[#0F172A] mb-[6px]">
          Data Organisasi
        </div>

        {/* Row 1: Nama Penyelenggara + Jenis Penyelenggara */}
        <div className="grid grid-cols-2 gap-[14px]">
          <div className="flex flex-col gap-[8px]">
            <label htmlFor="org-name" className="text-[13.5px] font-semibold text-[#0F172A]">
              Nama Penyelenggara/Organisasi
            </label>
            <input
              {...register("name")}
              id="org-name"
              type="text"
              maxLength={150}
              placeholder="Nama resmi organisasi"
              autoComplete="organization"
              className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors ${
                errors.name
                  ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/20"
                  : "border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              }`}
              aria-invalid={errors.name ? true : undefined}
            />
            {errors.name && (
              <p className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-[8px]">
            <label htmlFor="org-type" className="text-[13.5px] font-semibold text-[#0F172A]">
              Jenis Penyelenggara
            </label>
            <select
              id="org-type"
              className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20width%3D'16'%20height%3D'16'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'%2364748b'%20stroke-width%3D'2'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'm6%209%206%206%206-6'%2F%3E%3C%2Fsvg%3E")] bg-no-repeat bg-[right_14px_center] pr-[42px] border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15`}
            >
              <option value="">Pilih jenis</option>
              {organizerTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Email Instansi */}
        <div className="flex flex-col gap-[8px]">
          <label htmlFor="org-email" className="text-[13.5px] font-semibold text-[#0F172A]">
            Email Instansi
          </label>
          <input
            {...register("email")}
            id="org-email"
            type="email"
            maxLength={150}
            placeholder="contoh@organisasi.ac.id"
            autoComplete="email"
            className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors ${
              errors.email
                ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/20"
                : "border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            }`}
            aria-invalid={errors.email ? true : undefined}
          />
          {errors.email && (
            <p className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
              {errors.email.message}
            </p>
          )}
          <p className="text-[11px] text-[#94A3B8] leading-[1.5]">
            Gunakan email resmi instansi atau organisasi, bukan email pribadi seperti Gmail atau Yahoo. Contoh valid: kegiatan@kampus.ac.id.
          </p>
        </div>

        {/* Row 2: Nomor Kontak + Kampus Sasaran */}
        <div className="grid grid-cols-2 gap-[14px]">
          <div className="flex flex-col gap-[8px]">
            <label htmlFor="org-phone" className="text-[13.5px] font-semibold text-[#0F172A]">
              Nomor Kontak
            </label>
            <input
              id="org-phone"
              type="tel"
              maxLength={20}
              placeholder="08xxxxxxxxxx"
              autoComplete="tel"
              className="h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>

          <div className="flex flex-col gap-[8px]">
            <label htmlFor="org-target" className="text-[13.5px] font-semibold text-[#0F172A] flex items-center gap-[4px]">
              Kampus Sasaran <small className="font-normal text-[#94A3B8]">(opsional)</small>
            </label>
            <select
              id="org-target"
              className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20width%3D'16'%20height%3D'16'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'%2364748b'%20stroke-width%3D'2'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'm6%209%206%206%206-6'%2F%3E%3C%2Fsvg%3E")] bg-no-repeat bg-[right_14px_center] pr-[42px] border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15`}
            >
              <option value="">Pilih kampus sasaran</option>
              {targetCampuses.map((campus) => (
                <option key={campus} value={campus}>
                  {campus}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 3: Kata Sandi + Konfirmasi */}
        <div className="grid grid-cols-2 gap-[14px]">
          <div className="flex flex-col gap-[8px]">
            <label htmlFor="org-password" className="text-[13.5px] font-semibold text-[#0F172A]">
              Kata Sandi
            </label>
            <input
              {...register("password")}
              id="org-password"
              type="password"
              maxLength={100}
              placeholder="Minimal 8 karakter"
              autoComplete="new-password"
              className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors ${
                errors.password
                  ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/20"
                  : "border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              }`}
              aria-invalid={errors.password ? true : undefined}
            />
            {errors.password && (
              <p className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-[8px]">
            <label htmlFor="org-password-confirm" className="text-[13.5px] font-semibold text-[#0F172A]">
              Konfirmasi Kata Sandi
            </label>
            <input
              {...register("passwordConfirm")}
              id="org-password-confirm"
              type="password"
              maxLength={100}
              placeholder="Ulangi kata sandi"
              autoComplete="new-password"
              className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors ${
                errors.passwordConfirm
                  ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/20"
                  : "border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              }`}
              aria-invalid={errors.passwordConfirm ? true : undefined}
            />
            {errors.passwordConfirm && (
              <p className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
                {errors.passwordConfirm.message}
              </p>
            )}
          </div>
        </div>

        {/* Selanjutnya Button */}
        <Button
          type="button"
          onClick={handleNext}
          className="h-[48px] w-full rounded-[12px] bg-[#2563EB] text-white text-[15px] font-semibold shadow-[0_6px_16px_rgba(37,99,235,0.28)] hover:bg-[#1D4ED8] active:translate-y-[1px] transition-colors flex items-center justify-center gap-2"
          disabled={isSubmitting}
        >
          Selanjutnya
          <ChevronRight aria-hidden="true" className="size-4" strokeWidth={2} />
        </Button>
      </form>
    );
  }

  // Render Step 2: Verifikasi & Berkas Legalitas
  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-[18px]">
      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      {/* Step indicator */}
      <div className="flex flex-col gap-[12px] mb-[28px]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[8px]">
            <CheckCircle2 className="size-4 text-[#2563EB]" aria-hidden="true" />
            <span className="font-semibold text-[#0F172A]">Langkah 2 dari 2</span>
          </div>
          <span className="text-[#2563EB] font-medium">Verifikasi & Berkas Legalitas</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[8px]">
            <span className="size-4 rounded-full border-2 border-[#2563EB] bg-[#2563EB] text-white flex items-center justify-center text-[10px] font-bold">
              1
            </span>
            <span className="text-[#64748B]">Data Organisasi</span>
          </div>
          <div className="flex items-center gap-[8px]">
            <span className="size-4 rounded-full border-2 border-[#2563EB] text-[#2563EB] flex items-center justify-center text-[10px] font-bold">
              2
            </span>
            <span className="text-[#0F172A] font-semibold">Berkas Pendukung</span>
          </div>
        </div>
      </div>

      <div className="text-[12.5px] font-bold tracking-[0.1em] uppercase text-[#0F172A] mb-[6px]">
        Verifikasi Identitas Organisasi
      </div>
      <h3 className="text-[17px] font-bold text-[#0F172A] mb-[8px]">
        Unggah Berkas Legalitas
      </h3>
      <p className="text-[14.5px] text-[#64748B] mb-[22px]">
        Lampirkan dokumen pendukung resmi untuk memperkuat identitas organisasi dan mempercepat proses verifikasi oleh Admin RuangTumbuh.
      </p>

      {/* Note */}
      <div className="flex gap-[12px] p-[16px] border border-[#E2E8F0] rounded-[12px] bg-white mb-[24px]">
        <ShieldCheck className="size-4 text-[#94A3B8] mt-1 flex-shrink-0" aria-hidden="true" />
        <div>
          <b className="text-[#0F172A] font-semibold">Format yang didukung:</b> PDF, PNG, JPG (Maks. 5 MB per berkas). Dokumen dapat diunggah lebih dari satu (SK Kepengurusan, Surat Rekomendasi, Portofolio Kegiatan, dll).
        </div>
      </div>

      {/* Category + Level selects */}
      <div className="grid grid-cols-2 gap-[14px] mb-[20px]">
        <div className="flex flex-col gap-[8px]">
          <label htmlFor="doc-category" className="text-[14.5px] font-medium text-[#0F172A]">
            Kategori Dokumen Baru
          </label>
          <select
            id="doc-category"
            className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20width%3D'16'%20height%3D'16'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'%2364748b'%20stroke-width%3D'2'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'm6%209%206%206%206-6'%2F%3E%3C%2Fsvg%3E")] bg-no-repeat bg-[right_14px_center] pr-[42px] border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15`}
          >
            {DOC_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-[8px]">
          <label htmlFor="doc-level" className="text-[14.5px] font-medium text-[#0F172A]">
            Tingkat Kepentingan
          </label>
          <select
            id="doc-level"
            className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20width%3D'16'%20height%3D'16'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'%2364748b'%20stroke-width%3D'2'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'm6%209%206%206%206-6'%2F%3E%3C%2Fsvg%3E")] bg-no-repeat bg-[right_14px_center] pr-[42px] border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15`}
          >
            {DOC_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Dropzone */}
      <div
        className={`border-2 border-dashed rounded-[14px] p-[32px_24px] text-center bg-[#F8FAFC] transition-colors ${
          fileInfo ? "border-[#2563EB] bg-[#EFF6FF]" : "border-[#CBD5E1]"
        }`}
        onDragEnter={(e) => {
          e.preventDefault();
          e.currentTarget.classList.add("border-[#2563EB]", "bg-[#EFF6FF]");
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.currentTarget.classList.remove("border-[#2563EB]", "bg-[#EFF6FF]");
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.currentTarget.classList.add("border-[#2563EB]", "bg-[#EFF6FF]");
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.currentTarget.classList.remove("border-[#2563EB]", "bg-[#EFF6FF]");
          if (e.dataTransfer.files.length > 0) {
            addFiles(e.dataTransfer.files);
          }
        }}
      >
        <Upload className="size-8 text-[#2563EB] mx-auto mb-[14px]" aria-hidden="true" />
        <b className="block text-[15px] text-[#0F172A] font-semibold mb-[6px]">
          Tarik & lepas berkas ke sini, atau{" "}
          <u className="cursor-pointer text-[#2563EB]" onClick={() => document.getElementById("file-input")?.click()}>
            klik untuk memilih
          </u>
        </b>
        <p className="text-[14px] text-[#64748B] mx-auto mb-[16px] max-w-[380px]">
          Penyelenggara wajib menyertakan minimal 1 berkas legalitas resmi kampus.
        </p>
        <button
          type="button"
          onClick={() => document.getElementById("file-input")?.click()}
          className="inline-flex items-center gap-[8px] text-[14px] font-semibold text-[#0F172A] cursor-pointer"
        >
          <Upload className="size-4" aria-hidden="true" />
          Pilih Berkas Dari Komputer
        </button>
        <input
          id="file-input"
          type="file"
          accept=".pdf,.png,.jpg,.jpeg"
          multiple
          hidden
          onChange={(e) => e.target.files && addFiles(e.target.files)}
        />
      </div>

      {/* File list header */}
      <div className="flex justify-between text-[14px] text-[#64748B] mb-[12px]">
        <span>
          <b className="text-[#0F172A] font-bold">Daftar Berkas Terunggah</b>
          <span className="ml-2 font-semibold text-[#0F172A]">{uploadedFiles.length} Berkas</span>
        </span>
        <span>Ukuran total: {formatFileSize(totalSize)} / 25 MB</span>
      </div>

      {/* File list */}
      <ul className="flex flex-col gap-[12px] mb-[26px]">
        {uploadedFiles.map((item) => {
            const FileIcon = getFileIcon(item.file.type);
            return (
              <li
                key={item.id}
                className="flex items-center gap-[14px] p-[14px_16px] border border-[#E2E8F0] rounded-[12px] bg-white"
              >
                <FileIcon className="size-5 text-[#94A3B8] flex-shrink-0" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-[14px] text-[#0F172A] truncate">
                {item.file.name}
              </div>
              <div className="flex items-center gap-[8px] text-[13px] text-[#94A3B8]">
                <span>{formatFileSize(item.file.size)}</span>
                <span>•</span>
                <span>{item.category}</span>
              </div>
            </div>
            <span
              className={`text-[12px] font-bold px-[10px] py-[3px] rounded-full whitespace-nowrap ${
                item.level === "Dokumen Wajib (Utama)"
                  ? "bg-[#DBEAFE] text-[#1E40AF]"
                  : "bg-[#F1F5F9] text-[#94A3B8]"
              }`}
            >
              {item.level}
            </span>
            <button
              type="button"
              onClick={() => {
                const url = URL.createObjectURL(item.file);
                window.open(url, "_blank", "noopener");
                setTimeout(() => URL.revokeObjectURL(url), 60000);
              }}
              className="p-[6px] rounded-[8px] text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
              aria-label="Lihat"
            >
              <Eye className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => removeFile(item.id)}
              className="p-[6px] rounded-[8px] text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#B91C1C] cursor-pointer"
              aria-label="Hapus"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </li>
        )}
      )}
        {uploadedFiles.length === 0 && (
          <li className="py-[20px] text-center text-[#94A3B8] text-[14px] border border-dashed border-[#E2E8F0] rounded-[12px]">
            Belum ada berkas diunggah
          </li>
        )}
      </ul>

      {/* Catatan Tambahan */}
      <div className="flex flex-col gap-[8px] mb-[22px]">
        <label htmlFor="org-notes" className="text-[14.5px] font-medium text-[#0F172A]">
          Catatan Tambahan untuk Verifikator Admin (Opsional)
        </label>
        <textarea
          id="org-notes"
          maxLength={500}
          placeholder="Contoh: SK Pembina sedang dalam proses pembaruan cap basah rektorat, surat pengantar dekanat terlampir."
          className="h-[78px] w-full border border-[#E2E8F0] rounded-[10px] bg-white px-[14px] py-[12px] text-[14px] outline-none transition-colors resize-y focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
        />
      </div>

      {/* Agreement checkbox */}
      <div className="flex gap-[10px] items-start mb-[28px]">
        <input
          type="checkbox"
          id="org-agree"
          checked={agreeDocs}
          onChange={(e) => setAgreeDocs(e.target.checked)}
          className="size-4 mt-1 accent-[#2563EB] flex-shrink-0"
        />
        <label htmlFor="org-agree" className="text-[14px] text-[#1E293B] leading-[1.5]">
          Saya menyatakan dengan sebenar-benarnya bahwa dokumen yang dilampirkan adalah resmi, sah, dan dapat dipertanggungjawabkan atas nama institusi / organisasi.
        </label>
      </div>

      {/* File error/info messages */}
      {fileError && (
        <Alert tone="danger" className="mb-4">
          {fileError}
        </Alert>
      )}
      {fileInfo && !fileError && (
        <Alert tone="info" className="mb-4">
          {fileInfo}
        </Alert>
      )}

      {/* Actions: Kembali + Kirim & Verifikasi */}
      <div className="grid grid-cols-[1fr_2fr] gap-[16px]">
        <Button
          type="button"
          onClick={handleBack}
          variant="ghost"
          className="h-[50px] rounded-[12px] bg-white text-[#0F172A] font-semibold hover:bg-[#F1F5F9] flex items-center justify-center gap-2"
          disabled={isSubmitting}
        >
          <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
          Kembali
        </Button>
        <Button
          type="submit"
          className="h-[50px] rounded-[12px] bg-[#2563EB] text-white font-semibold shadow-[0_6px_16px_rgba(37,99,235,0.28)] hover:bg-[#1D4ED8] active:translate-y-[1px] transition-colors flex items-center justify-center gap-2"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <>
              Kirim & Verifikasi
              <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </>
          )}
        </Button>
      </div>

      {/* Secure note */}
      <div className="flex items-center justify-center gap-[10px] text-center text-[14px] text-[#64748B] mt-[26px]">
        <div className="flex size-5 items-center justify-center flex-shrink-0">
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
        </div>
        <span>Data berkas Anda dienkripsi secara aman dan hanya digunakan untuk validasi legalitas.</span>
      </div>
    </form>
  );
}