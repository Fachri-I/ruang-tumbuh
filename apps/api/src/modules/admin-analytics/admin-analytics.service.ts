import { Inject, Injectable, Logger } from "@nestjs/common";
import type { AnalyticsDailySignupsQuery } from "@ruang-tumbuh/shared";
import { REDIS, type RedisClient } from "../../common/redis/redis.types.js";
import { AdminAnalyticsRepository } from "./admin-analytics.repository.js";
import {
  toDailySignupsDto,
  type DailySignupsDto,
} from "./admin-analytics.presenter.js";
import { addDays, jakartaDate } from "./jakarta-date.js";

const CACHE_TTL_SECONDS = 60;

function cacheKey(days: number, to: string): string {
  return `analytics:daily-signups:v1:d${days}:${to}`;
}

@Injectable()
export class AdminAnalyticsService {
  private readonly logger = new Logger(AdminAnalyticsService.name);

  constructor(
    private readonly analytics: AdminAnalyticsRepository,
    @Inject(REDIS) private readonly redis: RedisClient,
  ) {}

  /**
   * A-42: agregasi harian WIB dengan cache Redis 60 detik. Kunci memuat tanggal
   * akhir WIB sehingga cache kedaluwarsa sendiri saat pergantian hari. Redis
   * yang gagal hanya melewati cache, tidak menggagalkan permintaan.
   */
  async dailySignups(
    query: AnalyticsDailySignupsQuery,
    now: Date = new Date(),
  ): Promise<DailySignupsDto> {
    const to = jakartaDate(now);
    const key = cacheKey(query.days, to);

    const cached = await this.readCache(key);
    if (cached) {
      return cached;
    }

    const from = addDays(to, -(query.days - 1));
    const snapshot = await this.analytics.snapshot(from, to);

    // Ambil data periode sebelumnya untuk perhitungan trend
    const prevTo = addDays(from, -1);
    const prevFrom = addDays(prevTo, -(query.days - 1));
    const previousSnapshot = await this.analytics.snapshot(prevFrom, prevTo);

    const result = toDailySignupsDto(snapshot, query.days, to, previousSnapshot);

    await this.writeCache(key, result);

    return result;
  }

  private async readCache(key: string): Promise<DailySignupsDto | null> {
    try {
      const raw = await this.redis.get(key);
      return raw ? (JSON.parse(raw) as DailySignupsDto) : null;
    } catch (error) {
      this.logWarn("analytics_cache_read_failed", error);
      return null;
    }
  }

  private async writeCache(
    key: string,
    result: DailySignupsDto,
  ): Promise<void> {
    try {
      await this.redis.setex(key, CACHE_TTL_SECONDS, JSON.stringify(result));
    } catch (error) {
      this.logWarn("analytics_cache_write_failed", error);
    }
  }

  private logWarn(event: string, error: unknown): void {
    this.logger.warn(
      `[${event}] error=${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
