import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import * as dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const { Client } = pg;

async function runMigration() {
  const connectionString =
    process.env.DATABASE_URL ||
    "postgres://postgres:postgres@localhost:5432/ruang_tumbuh";

  console.log(
    `[db:migrate] Menghubungkan ke ${connectionString.replace(/:[^:@]+@/, ":****@")}...`,
  );
  const client = new Client({ connectionString });

  try {
    await client.connect();
    console.log("[db:migrate] Berhasil terhubung ke database.");

    const migrationsDir = path.join(__dirname, "migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    if (files.length === 0) {
      throw new Error(`Tidak ada berkas migrasi di: ${migrationsDir}`);
    }

    await client.query("BEGIN");
    for (const file of files) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
      console.log(`[db:migrate] Menjalankan migrasi ${file}...`);
      await client.query(sql);
    }
    await client.query("COMMIT");

    console.log(`[db:migrate] ${files.length} migrasi berhasil dieksekusi.`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("[db:migrate] Gagal menjalankan migrasi:", err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runMigration();
