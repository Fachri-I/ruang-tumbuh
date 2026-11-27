import { Injectable, HttpStatus } from "@nestjs/common";
import pg from "pg";
import { DomainError } from "../../common/errors/domain-error.js";

const { Client } = pg;

@Injectable()
export class HealthService {
  async checkHealth(): Promise<{ status: string }> {
    const dbUrl =
      process.env.DATABASE_URL ||
      "postgres://postgres:postgres@localhost:5432/ruang_tumbuh";

    // Periksa koneksi PostgreSQL (timeout 1000ms)
    let dbOk = false;
    const client = new Client({
      connectionString: dbUrl,
      connectionTimeoutMillis: 1000,
    });

    try {
      await client.connect();
      await client.query("SELECT 1");
      dbOk = true;
    } catch {
      dbOk = false;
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
