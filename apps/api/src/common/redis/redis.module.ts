import { Global, Module } from "@nestjs/common";
import { Redis } from "@upstash/redis";
import { RateLimitService } from "./rate-limit.service.js";
import { REDIS, type RedisClient } from "./redis.types.js";
import { UpstashRedisAdapter } from "./upstash-redis.adapter.js";

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      useFactory: (): RedisClient => {
        const restUrl = process.env.UPSTASH_REDIS_REST_URL;
        const restToken = process.env.UPSTASH_REDIS_REST_TOKEN;

        if (!restUrl || !restToken) {
          console.error(
            "[redis] UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN harus diset",
          );
          throw new Error("Missing Upstash Redis REST credentials");
        }

        const client = new Redis({
          url: restUrl,
          token: restToken,
          // Nilai disimpan sebagai string mentah; pemanggil melakukan JSON.parse.
          automaticDeserialization: false,
        });

        // Klien REST bersifat stateless (HTTP), tidak perlu ditutup saat shutdown.
        console.log("[redis] Upstash REST client initialized");
        return new UpstashRedisAdapter(client);
      },
    },
    RateLimitService,
  ],
  exports: [REDIS, RateLimitService],
})
export class RedisModule {}
