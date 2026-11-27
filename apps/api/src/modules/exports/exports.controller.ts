import { Controller, Get, Param, Query, Res } from "@nestjs/common";
import { ExportRegistrantsQuerySchema } from "@ruang-tumbuh/shared";
import type { FastifyReply } from "fastify";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  CurrentAccount,
  RequireVerifiedOrganizer,
  Roles,
} from "../../common/decorators/auth.decorators.js";
import { parseEventId } from "../events/events.params.js";
import { ExportsService } from "./exports.service.js";

/**
 * A-34: unduh pendaftar sebagai CSV/XLSX. Respons berupa isi berkas (bukan
 * amplop JSON) sehingga `@Res()` dipakai langsung. Hanya penyelenggara
 * `APPROVED`; status dibaca dari database oleh `VerifiedOrganizerGuard`.
 */
@Controller("organizer/events")
@Roles("ORGANIZER")
@RequireVerifiedOrganizer()
export class ExportsController {
  constructor(private readonly exports: ExportsService) {}

  @Get(":eventId/registrations/export")
  async registrants(
    @Param() params: unknown,
    @Query() query: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const file = await this.exports.exportRegistrants(
      account,
      parseEventId(params),
      ExportRegistrantsQuerySchema.parse(query),
    );

    reply.header("Content-Type", file.contentType);
    reply.header(
      "Content-Disposition",
      `attachment; filename="${file.filename}"`,
    );
    reply.header("Cache-Control", "no-store");
    reply.send(file.stream);
  }
}
