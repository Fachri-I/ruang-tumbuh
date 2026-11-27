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
  CreateRegistrationRequestSchema,
  StudentRegistrationListQuerySchema,
} from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  CurrentAccount,
  RequireEmailVerified,
  Roles,
} from "../../common/decorators/auth.decorators.js";
import { parseEventId } from "../events/events.params.js";
import { parseRegistrationId } from "./registrations.params.js";
import { RegistrationsService } from "./registrations.service.js";

/**
 * A-15 sampai A-18. Seluruh rute hanya untuk mahasiswa; A-15 juga menuntut
 * email terverifikasi (guard membaca status terbaru dari database, S-10).
 */
@Controller()
@Roles("STUDENT")
export class RegistrationsController {
  constructor(private readonly registrations: RegistrationsService) {}

  /** A-15: daftar atau daftar ulang, `201`. */
  @Post("events/:eventId/registrations")
  @RequireEmailVerified()
  @HttpCode(HttpStatus.CREATED)
  register(
    @Param() params: unknown,
    @Body() body: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.registrations.register(
      account,
      parseEventId(params),
      CreateRegistrationRequestSchema.parse(body ?? {}),
    );
  }

  /** A-16: riwayat pendaftaran, `200`. */
  @Get("student/registrations")
  list(
    @Query() query: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.registrations.list(
      account,
      StudentRegistrationListQuerySchema.parse(query),
    );
  }

  /** A-17: detail pendaftaran + tiket, `200`. */
  @Get("student/registrations/:registrationId")
  detail(
    @Param() params: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.registrations.get(
      account,
      parseRegistrationId(params),
    );
  }

  /** A-18: batal, `200` dengan status `CANCELLED`. */
  @Post("student/registrations/:registrationId/cancel")
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param() params: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.registrations.cancel(
      account,
      parseRegistrationId(params),
    );
  }
}
