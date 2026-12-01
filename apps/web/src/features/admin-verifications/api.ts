import type { VerificationDecisionRequest } from "@ruang-tumbuh/shared";
import { apiFetch, type ApiMeta } from "@/lib/api/client";
import type {
  AdminPreviewUrl,
  AdminVerificationCounts,
  AdminVerificationDetail,
  AdminVerificationQueueItem,
} from "@/lib/types/contracts";
import type { AdminVerificationTab } from "./page-params";

/** Ukuran halaman antrean P-15 (A-38: bawaan 20, maksimum 50). */
export const ADMIN_VERIFICATION_PAGE_SIZE = 20;

export interface AdminQueueQuery {
  status: AdminVerificationTab;
  page?: number;
  pageSize?: number;
}

export interface AdminQueueResult {
  data: AdminVerificationQueueItem[];
  meta: ApiMeta;
}

export interface AdminQueueCounters {
  counts: AdminVerificationCounts;
  overdueCount: number;
}

const COUNT_KEYS = [
  "PENDING",
  "NEED_MORE_DOCS",
  "APPROVED",
  "REJECTED",
] as const satisfies ReadonlyArray<keyof AdminVerificationCounts>;

/**
 * `meta.counts` dan `meta.overdueCount` A-38 dipakai tab serta banner P-15.
 * Respons yang tidak lengkap dianggap tidak tersedia agar tab tidak
 * menampilkan angka palsu.
 */
export function readAdminQueueCounters(
  meta: ApiMeta | undefined,
): AdminQueueCounters | null {
  if (!meta) return null;

  const value = meta.counts;

  if (!value || typeof value !== "object") return null;

  const counts = value as Record<string, unknown>;

  if (
    COUNT_KEYS.some((key) => typeof counts[key] !== "number") ||
    typeof meta.overdueCount !== "number"
  ) {
    return null;
  }

  return {
    counts: {
      PENDING: counts.PENDING as number,
      NEED_MORE_DOCS: counts.NEED_MORE_DOCS as number,
      APPROVED: counts.APPROVED as number,
      REJECTED: counts.REJECTED as number,
    },
    overdueCount: meta.overdueCount,
  };
}

/**
 * A-38: antrean pengajuan verifikasi. `PENDING` diurutkan `createdAt` naik
 * (paling lama menunggu dulu), status lain `reviewedAt` menurun.
 */
export async function getAdminVerificationQueue(
  query: AdminQueueQuery,
): Promise<AdminQueueResult> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? ADMIN_VERIFICATION_PAGE_SIZE;
  const { data, meta } = await apiFetch<AdminVerificationQueueItem[]>(
    "/admin/verifications",
    {
      query: { status: query.status, page, pageSize },
      admin: true,
    },
  );

  return {
    data,
    meta: meta ?? {
      page,
      pageSize,
      totalItems: data.length,
      totalPages: 1,
    },
  };
}

/** A-39: detail pengajuan beserta organisasi, peninjau, dan riwayat. */
export async function getAdminVerificationDetail(
  verificationId: string,
): Promise<AdminVerificationDetail> {
  const { data } = await apiFetch<AdminVerificationDetail>(
    `/admin/verifications/${verificationId}`,
    { admin: true },
  );

  return data;
}

/**
 * A-40: presigned GET 120 detik untuk pratinjau berkas identitas. `404`
 * berarti berkas sudah dihapus sesuai retensi (D-21) atau tidak milik
 * pengajuan ini.
 */
export async function requestAdminPreviewUrl(
  verificationId: string,
  documentId: string,
): Promise<AdminPreviewUrl> {
  const { data } = await apiFetch<AdminPreviewUrl>(
    `/admin/verifications/${verificationId}/documents/${documentId}/preview-url`,
    { method: "POST", admin: true },
  );

  return data;
}

/**
 * A-41: keputusan admin. `notes` wajib untuk `REJECTED`/`NEED_MORE_DOCS`.
 * `409 VERIFICATION_ALREADY_DECIDED` berarti pengajuan sudah diproses admin
 * lain.
 */
export async function decideAdminVerification(
  verificationId: string,
  input: VerificationDecisionRequest,
): Promise<AdminVerificationDetail> {
  const { data } = await apiFetch<AdminVerificationDetail>(
    `/admin/verifications/${verificationId}/decision`,
    { method: "POST", body: input, admin: true },
  );

  return data;
}
