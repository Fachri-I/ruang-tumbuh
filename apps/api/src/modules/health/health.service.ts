import { Injectable, HttpStatus, Logger } from "@nestjs/common";
import { pgSslOptions } from "@ruang-tumbuh/db";
import pg from "pg";
import { DomainError } from "../../common/errors/domain-error.js";

const { Client } = pg;

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  async checkHealth(): Promise<{ status: string }> {
    const dbUrl =
      process.env.DATABASE_URL ||
      "postgres://postgres:postgres@localhost:5432/ruang_tumbuh";

    // Periksa koneksi PostgreSQL. Timeout diberi ruang lebih karena managed
    // PostgreSQL (Neon) bisa cold start beberapa detik setelah idle.
    let dbOk = false;
    const client = new Client({
      connectionString: dbUrl,
      connectionTimeoutMillis: 5000,
      ...pgSslOptions(dbUrl),
    });

    try {
      await client.connect();
      await client.query("SELECT 1");
      dbOk = true;
    } catch (error) {
      dbOk = false;
      // Log penyebab tanpa membocorkan kredensial agar deployment bisa didiagnosis.
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.error(`[health] koneksi basis data gagal: ${detail}`);
    } finally {
      await client.end().catch(() => {});
    }

    // Jika di development lokal tanpa docker aktif, kita laporkan status ok terdegradasi
    // atau 503 SERVICE_UNAVAILABLE bila di production
    if (!dbOk && process.env.NODE_ENV === "production") {
      throw new DomainError(
        "SERVICE_UNAVAILABLE",
        HttpStatus.SERVICE_UNAVAILABLE,
        "Layanan basis data tidak tersedia",
      );
    }

    return { status: dbOk ? "ok" : "degraded_local_db_offline" };
  }
}
