import { z } from "zod";

export const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().default(4000),
    LOG_LEVEL: z.string().default("info"),
    WEB_URL: z.string().url().default("http://localhost:3002"),
    WEB_ORIGIN: z.string().default("http://localhost:3002"),
    ADMIN_ORIGIN: z.string().default("http://admin.localhost:3002"),
    ADMIN_HOST: z.string().default("admin.localhost"),
    TRUSTED_PROXIES: z.string().default("127.0.0.1"),

    DATABASE_URL: z
      .string()
      .default("postgres://postgres:postgres@localhost:5432/ruang_tumbuh"),
    DB_POOL_MAX: z.coerce.number().default(20),
    REDIS_URL: z.string().default("redis://localhost:6379"),

    // Job terjadwal hanya didaftarkan oleh proses worker; `false` mematikan
    // pendaftaran (mis. saat menjalankan worker khusus email).
    JOBS_ENABLED: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),

    // S-31, S-34, S-35: Rahasia minimal 32 karakter dan WAJIB berbeda
    JWT_SECRET_PUBLIC: z
      .string()
      .min(32, "JWT_SECRET_PUBLIC wajib minimal 32 karakter"),
    JWT_SECRET_ADMIN: z
      .string()
      .min(32, "JWT_SECRET_ADMIN wajib minimal 32 karakter"),
    COOKIE_NAME_PUBLIC: z.string().default("rt_session"),
    COOKIE_NAME_ADMIN: z.string().default("rt_admin"),
    SESSION_TTL_PUBLIC_DAYS: z.coerce.number().default(7),
    SESSION_TTL_ADMIN_HOURS: z.coerce.number().default(8),

    S3_ENDPOINT: z.string().optional(),
    S3_PRESIGN_ENDPOINT: z.string().optional(),
    S3_REGION: z.string().default("us-east-1"),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_BUCKET_POSTERS: z.string().default("ruang-tumbuh-posters"),
    S3_BUCKET_LEGAL: z.string().default("ruang-tumbuh-legal"),
    STORAGE_PUBLIC_BASE_URL: z.string().optional(),
    UPLOAD_URL_TTL_SECONDS: z.coerce.number().int().positive().default(300),

    EMAIL_PROVIDER: z.enum(["smtp", "resend", "brevo"]).default("smtp"),
    EMAIL_FROM: z.string().default("Ruang Tumbuh <no-reply@ruangtumbuh.id>"),
    SMTP_URL: z.string().optional(),
    RESEND_API_KEY: z.string().optional(),
    BREVO_API_KEY: z.string().optional(),
    SENTRY_DSN: z.string().optional(),

    // S-35: dokumentasi OpenAPI hanya untuk staging/development. Nilai eksplisit
    // `false` mematikan walau bukan production; default mati di production.
    OPENAPI_ENABLED: z.enum(["true", "false"]).optional(),
  })
  .refine((env) => env.JWT_SECRET_PUBLIC !== env.JWT_SECRET_ADMIN, {
    message:
      "S-31: JWT_SECRET_PUBLIC dan JWT_SECRET_ADMIN wajib BERBEDA demi keamanan pemisahan host",
    path: ["JWT_SECRET_ADMIN"],
  });

export type Env = z.infer<typeof EnvSchema>;

export function validateEnv(env: Record<string, unknown> = process.env): Env {
  const result = EnvSchema.safeParse(env);
  if (!result.success) {
    console.error("❌ FATAL: Konfigurasi variabel lingkungan tidak valid:");
    for (const issue of result.error.issues) {
      console.error(`   - [${issue.path.join(".")}] ${issue.message}`);
    }
    process.exit(1);
  }
  return result.data;
}
