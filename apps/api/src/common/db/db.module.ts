import {
  Global,
  Inject,
  Injectable,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { createDb, type Database } from "@ruang-tumbuh/db";
import type { Pool } from "pg";

export const DB = Symbol("DB");

export interface DbConnection {
  db: Database;
  pool: Pool;
}

@Injectable()
class DbPoolCloser implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  async onApplicationShutdown(): Promise<void> {
    await this.connection.pool.end().catch(() => undefined);
  }
}

@Global()
@Module({
  providers: [
    {
      provide: DB,
      useFactory: (): DbConnection => {
        const databaseUrl =
          process.env.DATABASE_URL ??
          "postgres://postgres:postgres@localhost:5432/ruang_tumbuh";
        const configuredPoolMax = Number(process.env.DB_POOL_MAX ?? 20);
        const maxPool =
          Number.isFinite(configuredPoolMax) && configuredPoolMax > 0
            ? configuredPoolMax
            : 20;

        return createDb(databaseUrl, maxPool);
      },
    },
    DbPoolCloser,
  ],
  exports: [DB],
})
export class DbModule {}
