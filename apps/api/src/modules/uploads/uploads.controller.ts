import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { PresignUploadRequestSchema } from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  CurrentAccount,
  RequireEmailVerified,
  Roles,
} from "../../common/decorators/auth.decorators.js";
import { UploadsService } from "./uploads.service.js";

/**
 * A-22: presigned `PUT` untuk poster dan dokumen legalitas. Email wajib
 * terverifikasi untuk keduanya, sedangkan status `APPROVED` hanya diminta
 * untuk `POSTER` (diperiksa di service karena bergantung isi permintaan).
 */
@Controller("organizer/uploads")
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @Post("presign")
  @Roles("ORGANIZER")
  @RequireEmailVerified()
  @HttpCode(HttpStatus.OK)
  presign(
    @Body() body: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.uploads.presign(
      account,
      PresignUploadRequestSchema.parse(body),
    );
  }
}
