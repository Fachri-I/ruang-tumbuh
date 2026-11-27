import { Controller, Get, Res } from "@nestjs/common";
import type { FastifyReply } from "fastify";
import { Roles } from "../common/decorators/auth.decorators.js";
import { buildOpenApiDocument } from "./openapi.builder.js";

/**
 * W3-17: publikasi spesifikasi OpenAPI untuk FE di host admin. Rute ini
 * operasional (bukan salah satu dari 43 endpoint kontrak) dan hanya dapat
 * dibaca Super Admin. `@Res()` dipakai karena respons berupa dokumen JSON
 * mentah, bukan amplop `{ data }`.
 */
@Controller("admin/openapi")
@Roles("SUPER_ADMIN")
export class OpenApiController {
  private readonly document = buildOpenApiDocument();

  @Get()
  get(@Res() reply: FastifyReply): void {
    reply.header("Content-Type", "application/json; charset=utf-8");
    reply.header("Cache-Control", "no-store");
    reply.send(this.document);
  }
}
