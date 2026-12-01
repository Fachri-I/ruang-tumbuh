import {
  Global,
  Inject,
  Injectable,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { Redis } from "ioredis";
import { RateLimitService } from "./rate-limit.service.js";
import { REDIS } from "./redis.types.js";

@Injectable()
class RedisCloser implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly client: Redis) {}

  async onApplicationShutdown(): Promise<void> {
    await this.client.quit().catch(() => this.client.disconnect());
  }
}

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      useFactory: (): Redis => {
        let loggedError = false;
        const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
        
        // Parse URL untuk detect TLS
        const isTLS = redisUrl.startsWith("rediss://");
        
        const client = new Redis(redisUrl, {
          // Login gagal tertutup saat Redis mati: jangan menahan perintah
          // tanpa batas dan jangan mengantre saat koneksi belum siap (S-03).
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
          retryStrategy: (attempt: number) => Math.min(attempt * 200, 2_000),
          // TLS config untuk Upstash/serverless Redis
          ...(isTLS && {
            tls: {
              rejectUnauthorized: false, // Upstash menggunakan self-signed cert
            },
          }),
        });

        client.on("error", (error: Error) => {
          if (!loggedError) {
            loggedError = true;
            console.error(`[redis] Koneksi gagal: ${error.message}`);
          }
        });

        client.on("connect", () => {
          console.log("[redis] Koneksi berhasil");
        });

        return client;
      },
    },
    RedisCloser,
    RateLimitService,
  ],
  exports: [REDIS, RateLimitService],
})
export class RedisModule {}
