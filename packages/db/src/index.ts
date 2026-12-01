import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { pgSslOptions } from "./connection-options.js";
import * as schema from "./schema/index.js";

const { Pool } = pg;

export * from "./schema/index.js";
export * from "./connection-options.js";
export { schema };

export function createDb(databaseUrl: string, maxPool = 20) {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: maxPool,
    ...pgSslOptions(databaseUrl),
  });

  const db = drizzle(pool, { schema });
  return { db, pool };
}

export type Database = ReturnType<typeof createDb>["db"];
