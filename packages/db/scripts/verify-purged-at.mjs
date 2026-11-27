import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../../../.env") });

const connectionString =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@localhost:5432/ruang_tumbuh";

const client = new pg.Client({ connectionString });

try {
  await client.connect();

  const { rows } = await client.query(`
    SELECT column_name, data_type, is_nullable, col_description(
      'organization_verification_documents'::regclass,
      ordinal_position
    ) AS comment
    FROM information_schema.columns
    WHERE table_name = 'organization_verification_documents'
      AND column_name = 'purged_at'
  `);

  if (rows.length !== 1) {
    throw new Error(
      "Kolom organization_verification_documents.purged_at tidak ditemukan.",
    );
  }

  const column = rows[0];

  if (column.data_type !== "timestamp with time zone") {
    throw new Error(
      `Tipe purged_at salah: ${column.data_type}, seharusnya timestamp with time zone.`,
    );
  }

  if (column.is_nullable !== "YES") {
    throw new Error("Kolom purged_at harus NULL-able (D-21).");
  }

  if (!column.comment) {
    throw new Error("Komentar kolom purged_at belum terpasang.");
  }

  console.log(
    "[verify-purged-at] OK: purged_at TIMESTAMPTZ NULL dan komentar terpasang.",
  );
} catch (error) {
  console.error("[verify-purged-at] GAGAL:", error.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
