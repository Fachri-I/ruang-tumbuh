import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

/**
 * Pemeriksa integritas pasca-uji (BACKEND 14): `events.current_registered`
 * harus sama dengan jumlah baris `event_registrations` berstatus `REGISTERED`
 * atau `ATTENDED` untuk setiap acara. Jalankan setelah uji balapan, k6, atau
 * pemulihan data:
 *
 *   pnpm --filter @ruang-tumbuh/db db:check-quota
 *
 * Kode keluar `1` bila ada ketidakcocokan agar dapat dipakai di CI.
 */

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../../../.env") });

const connectionString =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@localhost:5432/ruang_tumbuh";

const client = new pg.Client({ connectionString });

async function main() {
  await client.connect();

  const { rows } = await client.query(`
    SELECT
      e.id,
      e.title,
      e.status,
      e.max_quota,
      e.current_registered,
      COUNT(r.id)::int AS actual_registered
    FROM events e
    LEFT JOIN event_registrations r
      ON r.event_id = e.id
     AND r.status IN ('REGISTERED', 'ATTENDED')
    GROUP BY e.id, e.title, e.status, e.max_quota, e.current_registered
    HAVING e.current_registered <> COUNT(r.id)
    ORDER BY e.id
  `);

  const { rows: overflowRows } = await client.query(`
    SELECT id, title, status, max_quota, current_registered
    FROM events
    WHERE max_quota IS NOT NULL
      AND current_registered > max_quota
    ORDER BY id
  `);

  console.log("==================================================");
  console.log(" PEMERIKSA current_registered");
  console.log("==================================================");

  if (rows.length === 0) {
    console.log("[LULUS] current_registered = jumlah REGISTERED/ATTENDED di semua acara.");
  } else {
    console.error(`[GAGAL] ${rows.length} acara tidak konsisten:`);
    for (const row of rows) {
      console.error(
        `  - ${row.id} (${row.status}) "${row.title}": ` +
          `current_registered=${row.current_registered}, ` +
          `REGISTERED/ATTENDED=${row.actual_registered}`,
      );
    }
  }

  if (overflowRows.length === 0) {
    console.log("[LULUS] Tidak ada acara dengan current_registered > max_quota.");
  } else {
    console.error(
      `[GAGAL] ${overflowRows.length} acara melebihi kuota (anti overselling):`,
    );
    for (const row of overflowRows) {
      console.error(
        `  - ${row.id} (${row.status}) "${row.title}": ` +
          `current_registered=${row.current_registered}, max_quota=${row.max_quota}`,
      );
    }
  }

  console.log("==================================================");
  console.log(
    ` HASIL: ${rows.length === 0 && overflowRows.length === 0 ? "LULUS" : "GAGAL"}`,
  );
  console.log("==================================================");

  if (rows.length > 0 || overflowRows.length > 0) {
    process.exitCode = 1;
  }
}

try {
  await main();
} catch (error) {
  console.error("\n[FATAL] Pemeriksaan tidak dapat dijalankan:", error.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
