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
  RegistrantListQuerySchema,
  RejectRegistrantRequestSchema,
} from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  CurrentAccount,
  RequireVerifiedOrganizer,
  Roles,
} from "../../common/decorators/auth.decorators.js";
import { parseEventId } from "../events/events.params.js";
import { parseOrganizerRegistrationParams } from "./registrations.params.js";
import { RegistrationsService } from "./registrations.service.js";

/**
 * A-31 sampai A-33: daftar pendaftar, terima, dan tolak. Seluruh rute hanya
 * untuk penyelenggara `APPROVED`; status dibaca dari database oleh
 * `VerifiedOrganizerGuard` (S-10).
 */
@Controller("organizer/events")
@Roles("ORGANIZER")
@RequireVerifiedOrganizer()
export class RegistrantsController {
  constructor(private readonly registrations: RegistrationsService) {}

  /** A-31: daftar pendaftar + `meta.counts` dan `meta.event`. */
  @Get(":eventId/registrations")
  list(
    @Param() params: unknown,
    @Query() query: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.registrations.listRegistrants(
      account,
      parseEventId(params),
      RegistrantListQuerySchema.parse(query),
    );
  }

  /** A-32: terima pendaftar `PENDING`, `200`. */
  @Post(":eventId/registrations/:registrationId/accept")
  @HttpCode(HttpStatus.OK)
  accept(
    @Param() params: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    const { eventId, registrationId } =
      parseOrganizerRegistrationParams(params);

    return this.registrations.accept(account, eventId, registrationId);
  }

  /** A-33: tolak pendaftar `PENDING` (final), `200`. */
  @Post(":eventId/registrations/:registrationId/reject")
  @HttpCode(HttpStatus.OK)
  reject(
    @Param() params: unknown,
    @Body() body: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    const { eventId, registrationId } =
      parseOrganizerRegistrationParams(params);

    return this.registrations.reject(
      account,
      eventId,
      registrationId,
      RejectRegistrantRequestSchema.parse(body ?? {}),
    );
  }
}
