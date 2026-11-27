import { Inject, Injectable, Logger } from "@nestjs/common";
import { REDIS, type RedisClient } from "../redis/redis.types.js";

/** Kunci penghitung versi cache katalog (BACKEND 6.7). */
export const CATALOG_VERSION_KEY = "catalog:version";

/**
 * Menaikkan versi cache katalog setelah perubahan yang memengaruhi A-11
 * (terbit, ubah pada acara terbit, batal, hapus). Kegagalan Redis tidak
 * menggagalkan respons: cache lama akan kedaluwarsa sendiri dalam 15 detik.
 */
@Injectable()
export class CatalogVersionService {
  private readonly logger = new Logger(CatalogVersionService.name);

  constructor(@Inject(REDIS) private readonly redis: RedisClient) {}

  async bump(): Promise<void> {
    try {
      await this.redis.incr(CATALOG_VERSION_KEY);
    } catch (error) {
      this.logger.warn(
        `[catalog_version_unavailable] error=${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
