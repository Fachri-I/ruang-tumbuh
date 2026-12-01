import type { Redis } from "@upstash/redis";
import type { RedisClient } from "./redis.types.js";

/**
 * Adaptor tipis di atas klien REST Upstash agar sesuai dengan antarmuka
 * `RedisClient` yang dipakai layanan (mirip perintah ioredis).
 *
 * Perbedaan penting yang dijembatani di sini:
 * - `SET key value EX n NX` di ioredis menerima argumen posisional, sedangkan
 *   Upstash menerima objek opsi `{ ex, nx }`.
 * - Upstash mendeserialisasi JSON secara otomatis; antarmuka kita mengharapkan
 *   string mentah sehingga pemanggil tetap melakukan `JSON.parse` sendiri.
 */
export class UpstashRedisAdapter implements RedisClient {
  constructor(private readonly client: Redis) {}

  get(key: string): Promise<string | null> {
    return this.client.get<string>(key);
  }

  incr(key: string): Promise<number> {
    return this.client.incr(key);
  }

  expire(key: string, seconds: number): Promise<number> {
    return this.client.expire(key, seconds);
  }

  ttl(key: string): Promise<number> {
    return this.client.ttl(key);
  }

  del(...keys: string[]): Promise<number> {
    return this.client.del(...keys);
  }

  async set(
    key: string,
    value: string,
    _secondsToken: "EX",
    seconds: number,
    _nx: "NX",
  ): Promise<"OK" | null> {
    const result = await this.client.set(key, value, {
      ex: seconds,
      nx: true,
    });

    return result === null ? null : "OK";
  }

  async setex(key: string, seconds: number, value: string): Promise<"OK"> {
    await this.client.setex(key, seconds, value);
    return "OK";
  }
}
