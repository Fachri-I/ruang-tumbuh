import {
  Global,
  Inject,
  Injectable,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { Redis } from "@upstash/redis";
import { RateLimitService } from "./rate-limit.service.js";
import { REDIS } from "./redis.types.js";

@Injectable()
class RedisCloser implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly _client: Redis) {}

  async onApplicationShutdown(): Promise<void> {
    // Upstash REST client tidak perlu close (stateless HTTP)
  }
}

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      useFactory: (): Redis => {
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
        });

        console.log("[redis] Upstash REST client initialized");
        return client;
      },
    },
    RedisCloser,
    RateLimitService,
  ],
  exports: [REDIS, RateLimitService],
})
export class RedisModule {}
