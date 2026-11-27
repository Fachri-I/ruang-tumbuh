import {
  Controller,
  Get,
  HttpStatus,
  Param,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import { PublicEventListQuerySchema } from "@ruang-tumbuh/shared";
import type { FastifyReply, FastifyRequest } from "fastify";
import { Public } from "../../common/decorators/auth.decorators.js";
import { computeEtag, matchesIfNoneMatch } from "../../common/http/etag.js";
import { parseEventId } from "./events.params.js";
import { EventsService } from "./events.service.js";

const CATALOG_CACHE_CONTROL = "public, max-age=15, s-maxage=60";
const DETAIL_CACHE_CONTROL = "public, max-age=10, s-maxage=30";

/**
 * Menulis ETag dan kebijakan cache, lalu `304` bila `If-None-Match` cocok.
 * Respons publik sudah berbentuk amplop `{ data, meta? }` sehingga interceptor
 * amplop tidak perlu menambahkan lapisan kedua.
 */
function sendWithCache(
  reply: FastifyReply,
  request: FastifyRequest,
  payload: unknown,
  cacheControl: string,
): void {
  const etag = computeEtag(payload);

  reply.header("Cache-Control", cacheControl);
  reply.header("ETag", etag);

  if (matchesIfNoneMatch(request.headers["if-none-match"], etag)) {
    reply.status(HttpStatus.NOT_MODIFIED).send();
    return;
  }

  reply.status(HttpStatus.OK).send(payload);
}

/**
 * A-11 dan A-12: katalog dan detail acara publik. Tidak memuat data personal
 * pemanggil sehingga aman di-cache (S-23).
 */
@Controller("events")
@Public()
export class EventsPublicController {
  constructor(private readonly events: EventsService) {}

  /** A-11: `200 { data: EventSummary[], meta }` + `ETag`. */
  @Get()
  async list(
    @Query() query: unknown,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const result = await this.events.listPublic(
      PublicEventListQuerySchema.parse(query),
    );

    sendWithCache(reply, request, result, CATALOG_CACHE_CONTROL);
  }

  /** A-12: `200 { data: EventDetail }` + `ETag`; `DRAFT` = `404`. */
  @Get(":eventId")
  async detail(
    @Param() params: unknown,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const event = await this.events.getPublic(parseEventId(params));

    sendWithCache(reply, request, { data: event }, DETAIL_CACHE_CONTROL);
  }
}
