/**
 * Header keamanan S-19 dan CSP Report-Only S-22. Fungsi murni agar dapat
 * diuji tanpa menjalankan Next; `next.config.ts` mengimpor hasilnya.
 */
export interface SecurityHeader {
  key: string;
  value: string;
}

export interface SecurityHeaderOptions {
  /** HSTS hanya dikirim di produksi (S-19). */
  isProduction: boolean;
  /** Origin S3/CDN poster untuk `img-src` dan `connect-src` (PUT langsung). */
  storageOrigin?: string | null;
  /** `CSP_REPORT_URI`; bila kosong, direktif `report-uri` dihilangkan. */
  cspReportUri?: string | null;
}

/**
 * S-22 tahap 1: dikirim sebagai `Content-Security-Policy-Report-Only`.
 * `'unsafe-inline'` pada `script-src` diterima pada MVP karena P-01/P-02
 * memakai ISR (D-24, R-07).
 */
export function buildContentSecurityPolicy(
  options: Pick<SecurityHeaderOptions, "storageOrigin" | "cspReportUri">,
): string {
  const storage = options.storageOrigin?.trim();
  const directives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${storage ? ` ${storage}` : ""}`,
    "font-src 'self' data:",
    `connect-src 'self'${storage ? ` ${storage}` : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (options.cspReportUri?.trim()) {
    directives.push(`report-uri ${options.cspReportUri.trim()}`);
  }

  return directives.join("; ");
}

export function buildSecurityHeaders(
  options: SecurityHeaderOptions,
): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
    {
      key: "Content-Security-Policy-Report-Only",
      value: buildContentSecurityPolicy(options),
    },
  ];

  if (options.isProduction) {
    headers.push({
      key: "Strict-Transport-Security",
      // Enam bulan (S-19); dinaikkan ke satu tahun setelah staging stabil.
      value: "max-age=15552000; includeSubDomains",
    });
  }

  return headers;
}
