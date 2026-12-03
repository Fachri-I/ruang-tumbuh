import {
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { Redis as UpstashRedis } from "@upstash/redis";
import { Redis as Ioredis } from "ioredis";
import { RateLimitService } from "./rate-limit.service.js";
import { REDIS, type RedisClient } from "./redis.types.js";
import { UpstashRedisAdapter } from "./upstash-redis.adapter.js";

const logger = new Logger("RedisModule");

@Injectable()
class RedisCloser implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly client: RedisClient) {}

  async onApplicationShutdown(): Promise<void> {
    const client = this.client;
    if (client instanceof Ioredis) {
      await client.quit().catch(() => client.disconnect());
    }
  }
}

function createIoredisClient(redisUrl: string): Ioredis {
  let loggedError = false;
  const isTls = redisUrl.startsWith("rediss://");

  const client = new Ioredis(redisUrl, {
    // Dual-stack IPv4/IPv6 agar hostname internal Railway (`*.railway.internal`) dapat di-resolve.
    family: 0,
    // Login gagal tertutup saat Redis mati: jangan menahan perintah
    // tanpa batas dan jangan mengantre saat koneksi belum siap (S-03).
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    retryStrategy: (attempt: number) => Math.min(attempt * 200, 2_000),
    ...(isTls ? { tls: { rejectUnauthorized: false } } : {}),
  });

  client.on("error", (error: Error) => {
    if (!loggedError) {
      loggedError = true;
      logger.error(`[redis] Koneksi gagal: ${error.message}`);
    }
  });

  client.on("connect", () => {
    loggedError = false;
    logger.log("[redis] Koneksi ioredis berhasil");
  });

  return client;
}

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      useFactory: (): RedisClient => {
        const restUrl = process.env.UPSTASH_REDIS_REST_URL;
        const restToken = process.env.UPSTASH_REDIS_REST_TOKEN;

        if (restUrl && restToken) {
          const client = new UpstashRedis({
            url: restUrl,
            token: restToken,
            // Nilai disimpan sebagai string mentah; pemanggil melakukan JSON.parse.
            automaticDeserialization: false,
          });

          // Klien REST bersifat stateless (HTTP), tidak perlu ditutup saat shutdown.
          logger.log("[redis] Upstash REST client initialized");
          return new UpstashRedisAdapter(client);
        }

        const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
        logger.log("[redis] Menginisialisasi ioredis client via REDIS_URL");
        return createIoredisClient(redisUrl);
      },
    },
    RateLimitService,
    RedisCloser,
  ],
  exports: [REDIS, RateLimitService],
})
export class RedisModule {}
