import { Body, Controller, Get, Post } from "@nestjs/common";
import { SubmitVerificationRequestSchema } from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  CurrentAccount,
  RequireEmailVerified,
  Roles,
} from "../../common/decorators/auth.decorators.js";
import { OrganizerVerificationService } from "./organizer-verification.service.js";

/** A-20 dan A-21: status dan pengajuan verifikasi penyelenggara. */
@Controller("organizer/verification")
export class OrganizerVerificationController {
  constructor(
    private readonly verifications: OrganizerVerificationService,
  ) {}

  @Get()
  @Roles("ORGANIZER")
  overview(@CurrentAccount() account: AuthenticatedAccount) {
    return this.verifications.overview(account);
  }

  @Post()
  @Roles("ORGANIZER")
  @RequireEmailVerified()
  submit(
    @Body() body: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.verifications.submit(
      account,
      SubmitVerificationRequestSchema.parse(body),
    );
  }
}
