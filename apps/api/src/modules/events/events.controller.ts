import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import {
  CancelEventRequestSchema,
  CreateEventRequestSchema,
  OrganizerEventListQuerySchema,
  UpdateEventRequestSchema,
} from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  CurrentAccount,
  RequireVerifiedOrganizer,
  Roles,
} from "../../common/decorators/auth.decorators.js";
import { parseEventId } from "./events.params.js";
import { EventsService } from "./events.service.js";

/**
 * A-24 sampai A-30. Seluruh rute hanya untuk penyelenggara
 * `APPROVED`; status dibaca dari database oleh `VerifiedOrganizerGuard`
 * (S-10).
 */
@Controller("organizer/events")
@Roles("ORGANIZER")
@RequireVerifiedOrganizer()
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  list(
    @Query() query: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.events.list(
      account,
      OrganizerEventListQuerySchema.parse(query),
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() body: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.events.create(
      account,
      CreateEventRequestSchema.parse(body),
    );
  }

  @Get(":eventId")
  detail(
    @Param() params: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.events.get(account, parseEventId(params));
  }

  @Patch(":eventId")
  update(
    @Param() params: unknown,
    @Body() body: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.events.update(
      account,
      parseEventId(params),
      UpdateEventRequestSchema.parse(body),
    );
  }

  @Post(":eventId/publish")
  @HttpCode(HttpStatus.OK)
  publish(
    @Param() params: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.events.publish(account, parseEventId(params));
  }

  @Post(":eventId/cancel")
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param() params: unknown,
    @Body() body: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.events.cancel(
      account,
      parseEventId(params),
      CancelEventRequestSchema.parse(body),
    );
  }

  @Delete(":eventId")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param() params: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    return this.events.remove(account, parseEventId(params));
  }
}
