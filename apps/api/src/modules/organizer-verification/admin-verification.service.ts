import { Injectable, Logger } from "@nestjs/common";
import type {
  VerificationDecision,
  VerificationDecisionRequest,
  VerificationQueueQuery,
} from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import { EmailProducer } from "../../common/email/email-producer.service.js";
import type { VerificationEmailTemplate } from "../../common/email/email.types.js";
import { notFound } from "../../common/guards/guard.utils.js";
import {
  buildPageMeta,
  paginate,
} from "../../common/pagination/paginate.js";
import { RateLimitService } from "../../common/redis/rate-limit.service.js";
import { overdueCutoff } from "../../common/time/business-days.js";
import { StorageService } from "../uploads/storage.service.js";
import { AdminVerificationRepository } from "./admin-verification.repository.js";
import {
  toAdminVerificationDetailDto,
  toAdminVerificationQueueItemDto,
  type AdminVerificationDetailDto,
  type AdminVerificationQueueDto,
  type PreviewUrlDto,
} from "./admin-verification.presenter.js";

/** A-40: 30 pratinjau per 10 menit per admin (DESIGN_PLAN 3.8.1). */
const PREVIEW_RATE_LIMIT = 30;
const PREVIEW_RATE_WINDOW_SECONDS = 10 * 60;
const PREVIEW_TTL_SECONDS = 120;

const DECISION_EMAIL_TEMPLATES: Record<
  VerificationDecision,
  VerificationEmailTemplate
> = {
  APPROVED: "verification-approved",
  REJECTED: "verification-rejected",
  NEED_MORE_DOCS: "verification-need-more-docs",
};

/**
 * A-38 sampai A-41: verifikasi organisasi oleh Super Admin. Seluruh rute
 * hanya dilayani host admin dan `RolesGuard` mewajibkan `SUPER_ADMIN`.
 */
@Injectable()
export class AdminVerificationService {
  private readonly logger = new Logger(AdminVerificationService.name);

  constructor(
    private readonly verifications: AdminVerificationRepository,
    private readonly storage: StorageService,
    private readonly rateLimit: RateLimitService,
    private readonly email: EmailProducer,
  ) {}

  /** A-38: antrean pengajuan dengan counts dan penanda terlambat. */
  async queue(query: VerificationQueueQuery): Promise<AdminVerificationQueueDto> {
    const pagination = paginate({
      page: query.page,
      pageSize: query.pageSize,
      defaultSize: 20,
      maxSize: 50,
    });
    const overdueBefore = overdueCutoff(new Date());

    const result = await this.verifications.listQueue({
      status: query.status,
      limit: pagination.limit,
      offset: pagination.offset,
      overdueBefore,
    });

    return {
      data: result.rows.map((row) =>
        toAdminVerificationQueueItemDto(row, overdueBefore),
      ),
      meta: buildPageMeta({
        page: pagination.page,
        pageSize: pagination.pageSize,
        totalItems: result.totalItems,
        counts: result.counts,
        overdueCount: result.overdueCount,
      }),
    };
  }

  /** A-39: detail pengajuan, organisasi, peninjau, dan riwayat. */
  async detail(verificationId: string): Promise<AdminVerificationDetailDto> {
    const detail = await this.verifications.findDetail(verificationId);
    if (!detail) {
      throw notFound();
    }

    return toAdminVerificationDetailDto(detail);
  }

  /**
   * A-40: presigned GET 120 detik. `documentId` wajib milik
   * `verificationId`; berkas yang sudah dipurge dijawab `404` (D-21).
   */
  async previewUrl(
    account: AuthenticatedAccount,
    verificationId: string,
    documentId: string,
  ): Promise<PreviewUrlDto> {
    await this.rateLimit.assertWithin(
      `verification:preview:${account.id}`,
      PREVIEW_RATE_LIMIT,
      PREVIEW_RATE_WINDOW_SECONDS,
    );

    const document = await this.verifications.findDocumentForPreview(
      verificationId,
      documentId,
    );

    if (!document || document.purgedAt !== null) {
      throw notFound();
    }

    const url = await this.storage.presignGet(document.documentKey, {
      expiresInSeconds: PREVIEW_TTL_SECONDS,
      contentType: document.mimeType,
      filename: document.originalFilename,
    });

    this.logger.log(
      `[document_preview] adminId=${account.id} verificationId=${verificationId} documentId=${documentId}`,
    );

    return {
      url,
      expiresAt: new Date(
        Date.now() + PREVIEW_TTL_SECONDS * 1000,
      ).toISOString(),
      mimeType: document.mimeType,
      originalFilename: document.originalFilename,
    };
  }

  /**
   * A-41: keputusan admin dalam satu transaksi. Email hasil verifikasi
   * diantrekan setelah commit; kegagalan Redis tidak menggagalkan respons.
   */
  async decide(
    account: AuthenticatedAccount,
    verificationId: string,
    input: VerificationDecisionRequest,
  ): Promise<AdminVerificationDetailDto> {
    const result = await this.verifications.decide({
      verificationId,
      adminId: account.id,
      decision: input.decision,
      notes: input.notes ?? null,
    });

    this.logger.log(
      `[verification_decision] adminId=${account.id} verificationId=${verificationId} decision=${input.decision}`,
    );

    await this.email.enqueueVerificationDecision(
      DECISION_EMAIL_TEMPLATES[input.decision],
      result.organizationId,
      verificationId,
    );

    return this.detail(verificationId);
  }
}
