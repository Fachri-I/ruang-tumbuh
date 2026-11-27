import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema/index.js";

const { Pool } = pg;

export * from "./schema/index.js";
export { schema };

export function createDb(databaseUrl: string, maxPool = 20) {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: maxPool,
  });

  const db = drizzle(pool, { schema });
  return { db, pool };
}

export type Database = ReturnType<typeof createDb>["db"];
