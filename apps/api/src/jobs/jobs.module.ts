import { Module } from "@nestjs/common";
import { StorageModule } from "../modules/uploads/storage.module.js";
import { PurgeOrphanUploadsJob } from "./purge-orphan-uploads.job.js";
import { PurgeTokensJob } from "./purge-tokens.job.js";
import { PurgeVerificationDocumentsJob } from "./purge-verification-documents.job.js";
import { ReconcileQuotaJob } from "./reconcile-quota.job.js";
import { ScrubFormResponsesJob } from "./scrub-form-responses.job.js";

/**
 * Pekerjaan terjadwal BACKEND 8.4 dan retensi security Bagian 6. `DbModule`
 * bersifat global sehingga hanya storage yang perlu diimpor eksplisit untuk
 * job yang menyentuh bucket `legal-documents/`.
 */
@Module({
  imports: [StorageModule],
  providers: [
    PurgeTokensJob,
    PurgeOrphanUploadsJob,
    ReconcileQuotaJob,
    PurgeVerificationDocumentsJob,
    ScrubFormResponsesJob,
  ],
  exports: [
    PurgeTokensJob,
    PurgeOrphanUploadsJob,
    ReconcileQuotaJob,
    PurgeVerificationDocumentsJob,
    ScrubFormResponsesJob,
  ],
})
export class JobsModule {}
