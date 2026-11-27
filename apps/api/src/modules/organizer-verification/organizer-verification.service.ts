import { Injectable } from "@nestjs/common";
import type { SubmitVerificationRequest } from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import { notFound } from "../../common/guards/guard.utils.js";
import { StorageService } from "../uploads/storage.service.js";
import {
  toOrganizerVerificationDto,
  toVerificationSubmissionDto,
  type OrganizerVerificationDto,
  type VerificationSubmissionDto,
} from "./organizer-verification.presenter.js";
import {
  assertSubmittable,
  OrganizerVerificationRepository,
} from "./organizer-verification.repository.js";

@Injectable()
export class OrganizerVerificationService {
  constructor(
    private readonly verifications: OrganizerVerificationRepository,
    private readonly storage: StorageService,
  ) {}

  /** A-20: ringkasan verifikasi organisasi pemanggil. */
  async overview(
    account: AuthenticatedAccount,
  ): Promise<OrganizerVerificationDto> {
    const overview = await this.verifications.findOverview(account.id);
    if (!overview) {
      throw notFound();
    }

    return toOrganizerVerificationDto(overview);
  }

  /**
   * A-21: urutan galat mengikuti BACKEND 6.6. Status diperiksa lebih dulu
   * (di luar transaksi), lalu berkas diverifikasi ke storage, lalu transaksi
   * mengunci baris organisasi dan memeriksa ulang status secara otoritatif.
   */
  async submit(
    account: AuthenticatedAccount,
    input: SubmitVerificationRequest,
  ): Promise<VerificationSubmissionDto> {
    const state = await this.verifications.findSubmissionState(account.id);
    if (!state) {
      throw notFound();
    }
    assertSubmittable(state.latestStatus);

    const verified = await this.storage.verifyUploads(
      "VERIFICATION_DOCUMENT",
      account.id,
      input.documents,
    );

    const submission = await this.verifications.submit(account.id, verified);
    return toVerificationSubmissionDto(submission);
  }
}
