import { Inject, Injectable, Logger } from "@nestjs/common";
import type {
  CancelEventRequest,
  CreateEventRequest,
  OrganizerEventListQuery,
  PublicEventListQuery,
  UpdateEventRequest,
} from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  CATALOG_VERSION_KEY,
  CatalogVersionService,
} from "../../common/catalog/catalog-version.service.js";
import { EmailProducer } from "../../common/email/email-producer.service.js";
import { notFound } from "../../common/guards/guard.utils.js";
import {
  buildPageMeta,
  paginate,
} from "../../common/pagination/paginate.js";
import { REDIS, type RedisClient } from "../../common/redis/redis.types.js";
import { sanitizeMarkdown } from "../../common/sanitize/markdown.js";
import { StorageService } from "../uploads/storage.service.js";
import {
  toOrganizerEventDto,
  toOrganizerEventListItemDto,
  toPublicEventDetailDto,
  toPublicEventSummaryDto,
  type OrganizerEventDto,
  type OrganizerEventListItemDto,
  type PublicEventDetailDto,
  type PublicEventSummaryDto,
} from "./events.presenter.js";
import {
  EventsRepository,
  type OrganizerEventCounts,
} from "./events.repository.js";

const CATALOG_CACHE_TTL_SECONDS = 15;

function catalogCacheKey(
  version: string,
  page: number,
  pageSize: number,
): string {
  return `catalog:v${version}:p${page}:s${pageSize}`;
}

export interface OrganizerEventListMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  counts: OrganizerEventCounts;
}

export interface OrganizerEventListResult {
  data: OrganizerEventListItemDto[];
  meta: OrganizerEventListMeta;
}

export interface PublicEventListMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PublicEventListResult {
  data: PublicEventSummaryDto[];
  meta: PublicEventListMeta;
}

/** A-29: `OrganizerEvent` terbaru + jumlah email yang berhasil diantrekan. */
export interface EventCancellationDto {
  event: OrganizerEventDto;
  notifiedCount: number;
}

function sanitizeDescription(
  value: string | null | undefined,
): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  return sanitizeMarkdown(value);
}

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly events: EventsRepository,
    private readonly storage: StorageService,
    private readonly catalog: CatalogVersionService,
    private readonly email: EmailProducer,
    @Inject(REDIS) private readonly redis: RedisClient,
  ) {}

  /**
   * A-11: katalog publik dengan cache Redis 15 detik per versi. Kegagalan
   * Redis hanya melewati cache, tidak menggagalkan permintaan (BACKEND 6.7).
   */
  async listPublic(query: PublicEventListQuery): Promise<PublicEventListResult> {
    const pagination = paginate({
      page: query.page,
      pageSize: query.pageSize,
      defaultSize: 12,
      maxSize: 24,
    });

    const version = await this.currentCatalogVersion();
    const cacheKey =
      version === null
        ? null
        : catalogCacheKey(version, pagination.page, pagination.pageSize);

    if (cacheKey) {
      const cached = await this.readCatalogCache(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const { records, totalItems } = await this.events.listPublic(
      pagination.limit,
      pagination.offset,
    );

    const result: PublicEventListResult = {
      data: records.map((record) =>
        toPublicEventSummaryDto(record, this.storage),
      ),
      meta: buildPageMeta({
        page: pagination.page,
        pageSize: pagination.pageSize,
        totalItems,
      }),
    };

    if (cacheKey) {
      await this.writeCatalogCache(cacheKey, result);
    }

    return result;
  }

  /** A-12: detail publik; `DRAFT`, terhapus, dan ID tidak dikenal = 404. */
  async getPublic(eventId: string): Promise<PublicEventDetailDto> {
    const record = await this.events.findPublic(eventId);
    if (!record) {
      throw notFound();
    }

    return toPublicEventDetailDto(record, this.storage);
  }

  private async currentCatalogVersion(): Promise<string | null> {
    try {
      return (await this.redis.get(CATALOG_VERSION_KEY)) ?? "0";
    } catch (error) {
      this.logWarn("catalog_cache_version_unavailable", error);
      return null;
    }
  }

  private async readCatalogCache(
    key: string,
  ): Promise<PublicEventListResult | null> {
    try {
      const raw = await this.redis.get(key);
      return raw ? (JSON.parse(raw) as PublicEventListResult) : null;
    } catch (error) {
      this.logWarn("catalog_cache_read_failed", error);
      return null;
    }
  }

  private async writeCatalogCache(
    key: string,
    result: PublicEventListResult,
  ): Promise<void> {
    try {
      await this.redis.setex(
        key,
        CATALOG_CACHE_TTL_SECONDS,
        JSON.stringify(result),
      );
    } catch (error) {
      this.logWarn("catalog_cache_write_failed", error);
    }
  }

  private logWarn(event: string, error: unknown): void {
    this.logger.warn(
      `[${event}] error=${error instanceof Error ? error.message : String(error)}`,
    );
  }

  /** A-24: daftar tab dengan paginasi dan hitungan satu query. */
  async list(
    account: AuthenticatedAccount,
    query: OrganizerEventListQuery,
  ): Promise<OrganizerEventListResult> {
    const pagination = paginate({
      page: query.page,
      pageSize: query.pageSize,
      defaultSize: 20,
      maxSize: 50,
    });

    const [records, counts] = await Promise.all([
      this.events.list(
        account.id,
        query.tab,
        pagination.limit,
        pagination.offset,
      ),
      this.events.counts(account.id),
    ]);

    const totalItems = query.tab ? counts[query.tab] : counts.all;

    return {
      data: records.map((record) =>
        toOrganizerEventListItemDto(record, this.storage),
      ),
      meta: buildPageMeta({
        page: pagination.page,
        pageSize: pagination.pageSize,
        totalItems,
        counts,
      }),
    };
  }

  /** A-25: membuat draf; `organizer_id` berasal dari akun, bukan body. */
  async create(
    account: AuthenticatedAccount,
    input: CreateEventRequest,
  ): Promise<OrganizerEventDto> {
    await this.storage.assertPosterKey(account.id, input.posterKey);

    const record = await this.events.create(account.id, {
      title: input.title,
      category: input.category ?? null,
      location: input.location ?? null,
      description: sanitizeDescription(input.description),
      posterKey: input.posterKey ?? null,
      eventDate: input.eventDate ?? null,
      registrationDeadline: input.registrationDeadline ?? null,
      maxQuota: input.maxQuota ?? null,
      requiresSelection: input.requiresSelection,
      dynamicFormSchema: input.dynamicFormSchema,
      status: "DRAFT",
    });

    return toOrganizerEventDto(record, this.storage);
  }

  /** A-26: acara milik penyelenggara lain dijawab `404`. */
  async get(
    account: AuthenticatedAccount,
    eventId: string,
  ): Promise<OrganizerEventDto> {
    const record = await this.events.findOwned(account.id, eventId);
    if (!record) {
      throw notFound();
    }

    return toOrganizerEventDto(record, this.storage);
  }

  /** A-27: ubah parsial dengan aturan per status. */
  async update(
    account: AuthenticatedAccount,
    eventId: string,
    patch: UpdateEventRequest,
  ): Promise<OrganizerEventDto> {
    if (patch.posterKey !== undefined && patch.posterKey !== null) {
      await this.storage.assertPosterKey(account.id, patch.posterKey);
    }

    const normalized: UpdateEventRequest = {
      ...patch,
      ...(patch.description !== undefined
        ? {
            description:
              patch.description === null
                ? null
                : sanitizeMarkdown(patch.description),
          }
        : {}),
    };

    const result = await this.events.update(
      account.id,
      eventId,
      normalized,
      new Date(),
    );

    if (result.catalogChanged) {
      await this.catalog.bump();
    }

    return toOrganizerEventDto(result.event, this.storage);
  }

  /** A-28: terbitkan draf lalu naikkan versi cache katalog. */
  async publish(
    account: AuthenticatedAccount,
    eventId: string,
  ): Promise<OrganizerEventDto> {
    const record = await this.events.publish(account.id, eventId, new Date());
    await this.catalog.bump();

    return toOrganizerEventDto(record, this.storage);
  }

  /**
   * A-29: batal acara lalu kirim email ke pendaftar `PENDING` dan `REGISTERED`.
   * Email hanya diantrekan setelah transaksi commit; kegagalan Redis tidak
   * menggagalkan respons (`notifiedCount = 0`, BACKEND 8.3).
   */
  async cancel(
    account: AuthenticatedAccount,
    eventId: string,
    input: CancelEventRequest,
  ): Promise<EventCancellationDto> {
    const result = await this.events.cancel(
      account.id,
      eventId,
      input.reason,
      new Date(),
    );

    await this.catalog.bump();

    const notifiedCount = await this.email.enqueueEventCancelledBulk(
      result.event.id,
      result.recipients,
    );

    return {
      event: toOrganizerEventDto(result.event, this.storage),
      notifiedCount,
    };
  }

  /** A-30: hapus lunak draf; poster dibersihkan pekerjaan terjadwal. */
  async remove(
    account: AuthenticatedAccount,
    eventId: string,
  ): Promise<void> {
    await this.events.remove(account.id, eventId, new Date());
    await this.catalog.bump();
  }
}
