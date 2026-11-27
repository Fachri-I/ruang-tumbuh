import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import {
  VerificationDecisionRequestSchema,
  VerificationQueueQuerySchema,
} from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  CurrentAccount,
  Roles,
} from "../../common/decorators/auth.decorators.js";
import {
  parseVerificationDocumentParams,
  parseVerificationId,
} from "./admin-verification.params.js";
import { AdminVerificationService } from "./admin-verification.service.js";

/**
 * A-38 sampai A-41: verifikasi organisasi oleh Super Admin. `HostGuard`
 * memastikan rute `/admin/*` hanya dilayani host admin; `RolesGuard`
 * mewajibkan `SUPER_ADMIN` (S-08).
 */
@Controller("admin/verifications")
@Roles("SUPER_ADMIN")
export class AdminVerificationController {
  constructor(private readonly verifications: AdminVerificationService) {}

  @Get()
  queue(@Query() query: unknown) {
    return this.verifications.queue(VerificationQueueQuerySchema.parse(query));
  }

  @Get(":verificationId")
  detail(@Param() params: unknown) {
    return this.verifications.detail(parseVerificationId(params));
  }

  @Post(":verificationId/documents/:documentId/preview-url")
  @HttpCode(HttpStatus.OK)
  previewUrl(
    @Param() params: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    const { verificationId, documentId } =
      parseVerificationDocumentParams(params);

    return this.verifications.previewUrl(account, verificationId, documentId);
  }

  @Post(":verificationId/decision")
  @HttpCode(HttpStatus.OK)
  decide(
    @Param() params: unknown,
    @Body() body: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.verifications.decide(
      account,
      parseVerificationId(params),
      VerificationDecisionRequestSchema.parse(body),
    );
  }
}
