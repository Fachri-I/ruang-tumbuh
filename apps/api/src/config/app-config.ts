export const JWT_ISSUER = "ruang-tumbuh";

export type HostKind = "public" | "admin";

export interface AppConfig {
  adminHost: string;
  webOrigin: string;
  adminOrigin: string;
  cookiePublic: string;
  cookieAdmin: string;
  cookieDomain?: string | null;
  secretPublic: string;
  secretAdmin: string;
  sessionTtlPublicSeconds: number;
  sessionTtlAdminSeconds: number;
  webUrl: string;
  emailProvider: "smtp" | "resend" | "brevo";
  emailFrom: string;
  smtpUrl: string | null;
  resendApiKey: string | null;
  brevoApiKey: string | null;
  s3Endpoint: string | null;
  s3PresignEndpoint?: string | null;
  s3Region: string;
  s3AccessKeyId: string | null;
  s3SecretAccessKey: string | null;
  s3BucketPosters: string;
  s3BucketLegal: string;
  storagePublicBaseUrl: string | null;
  uploadUrlTtlSeconds: number;
  /**
   * S-35: spesifikasi OpenAPI hanya untuk development/staging. Default mati
   * saat `NODE_ENV=production`; staging yang memakai `NODE_ENV=production`
   * harus menyalakannya eksplisit lewat `OPENAPI_ENABLED=true`.
   */
  openapiEnabled: boolean;
}

export const APP_CONFIG = Symbol("APP_CONFIG");

function normalizeOrigin(origin: string): string {
  try {
    return new URL(origin).origin;
  } catch {
    return origin.replace(/\/+$/, "");
  }
}

function requireSecret(name: string, value: string | undefined): string {
  if (!value || Buffer.byteLength(value, "utf8") < 32) {
    throw new Error(`${name} wajib diisi dan minimal 32 byte (S-31).`);
  }
  return value;
}

/**
 * Membaca konfigurasi sesi dari variabel lingkungan. Dipakai oleh
 * `AppConfigModule`; validasi lengkap tetap dilakukan `env.schema.ts` saat boot.
 */
export function createAppConfig(
  env: NodeJS.ProcessEnv = process.env,
): AppConfig {
  const secretPublic = requireSecret(
    "JWT_SECRET_PUBLIC",
    env.JWT_SECRET_PUBLIC,
  );
  const secretAdmin = requireSecret("JWT_SECRET_ADMIN", env.JWT_SECRET_ADMIN);

  if (secretPublic === secretAdmin) {
    throw new Error(
      "JWT_SECRET_PUBLIC dan JWT_SECRET_ADMIN wajib berbeda (S-31).",
    );
  }

  return {
    adminHost: (env.ADMIN_HOST ?? "admin.localhost").toLowerCase(),
    webOrigin: normalizeOrigin(env.WEB_ORIGIN ?? "http://localhost:3000"),
    adminOrigin: normalizeOrigin(
      env.ADMIN_ORIGIN ?? "http://admin.localhost:3000",
    ),
    cookiePublic: env.COOKIE_NAME_PUBLIC ?? "rt_session",
    cookieAdmin: env.COOKIE_NAME_ADMIN ?? "rt_admin",
    cookieDomain: env.COOKIE_DOMAIN || null,
    secretPublic,
    secretAdmin,
    sessionTtlPublicSeconds:
      Number(env.SESSION_TTL_PUBLIC_DAYS ?? 7) * 24 * 60 * 60,
    sessionTtlAdminSeconds: Number(env.SESSION_TTL_ADMIN_HOURS ?? 8) * 60 * 60,
    webUrl: env.WEB_URL ?? "http://localhost:3000",
    emailProvider:
      env.EMAIL_PROVIDER === "resend"
        ? "resend"
        : env.EMAIL_PROVIDER === "brevo"
          ? "brevo"
          : "smtp",
    emailFrom: env.EMAIL_FROM ?? "Ruang Tumbuh <no-reply@ruangtumbuh.id>",
    smtpUrl: env.SMTP_URL ?? null,
    resendApiKey: env.RESEND_API_KEY || null,
    brevoApiKey: env.BREVO_API_KEY || null,
    s3Endpoint: env.S3_ENDPOINT || null,
    s3PresignEndpoint: env.S3_PRESIGN_ENDPOINT || null,
    s3Region: env.S3_REGION ?? "us-east-1",
    s3AccessKeyId: env.S3_ACCESS_KEY_ID || null,
    s3SecretAccessKey: env.S3_SECRET_ACCESS_KEY || null,
    s3BucketPosters: env.S3_BUCKET_POSTERS ?? "ruang-tumbuh-posters",
    s3BucketLegal: env.S3_BUCKET_LEGAL ?? "ruang-tumbuh-legal",
    storagePublicBaseUrl: env.STORAGE_PUBLIC_BASE_URL || null,
    uploadUrlTtlSeconds: Number(env.UPLOAD_URL_TTL_SECONDS ?? 300),
    openapiEnabled:
      env.OPENAPI_ENABLED === "true"
        ? true
        : env.OPENAPI_ENABLED === "false"
          ? false
          : (env.NODE_ENV ?? "development") !== "production",
  };
}

function normalizeHost(host: string): string {
  // Only parse as URL if it contains "://" (actual scheme delimiter)
  // Strings like "host:port" or "ADMIN.localhost:4000" are bare host:port, not URLs
  if (host.includes("://")) {
    try {
      const url = new URL(host);
      return url.hostname.toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
    } catch {
      // Fall through to bare host parsing
    }
  }
  // Treat as bare hostname (with optional port)
  return host.split(":")[0]?.toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "") ?? "";
}

/**
 * Menentukan jenis host dari nama host request. Port, kapitalisasi,
 * scheme, dan path diabaikan agar toleran terhadap konfigurasi.
 */
export function resolveHostKind(
  hostname: string | undefined,
  config: AppConfig,
): HostKind {
  const normalizedRequest = normalizeHost(hostname ?? "");
  const normalizedAdmin = normalizeHost(config.adminHost);
  return normalizedRequest === normalizedAdmin ? "admin" : "public";
}
