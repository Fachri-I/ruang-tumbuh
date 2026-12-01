/**
 * Opsi SSL tambahan untuk PostgreSQL.
 *
 * URL koneksi biasanya sudah membawa `sslmode` (mis. Neon/Supabase:
 * `?sslmode=require`). Bila variabel di production tidak menyertakannya,
 * penyedia managed PostgreSQL menolak koneksi non-TLS. Di sini kita hanya
 * menambahkan SSL untuk host non-lokal tanpa `sslmode` agar deployment tetap
 * bisa terhubung, sementara Postgres lokal di development tidak terpengaruh.
 */
export function pgSslOptions(
  databaseUrl: string,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): { ssl: boolean } | Record<string, never> {
  if (nodeEnv !== "production") {
    return {};
  }

  if (/[?&](sslmode|uselibpqcompat)=/i.test(databaseUrl)) {
    return {};
  }

  try {
    const { hostname } = new URL(databaseUrl);
    const isLocal =
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname.endsWith(".local");

    return isLocal ? {} : { ssl: true };
  } catch {
    return {};
  }
}
