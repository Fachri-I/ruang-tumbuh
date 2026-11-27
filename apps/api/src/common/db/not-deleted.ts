import { isNull, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

interface SoftDeletableTable {
  deletedAt: PgColumn;
}

/**
 * Klausa `deleted_at IS NULL` untuk semua query akun dan acara (BACKEND 4).
 */
export function notDeleted(table: SoftDeletableTable): SQL {
  return isNull(table.deletedAt);
}
