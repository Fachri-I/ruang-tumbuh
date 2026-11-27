import { describe, expect, it } from "vitest";
import {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
} from "./security-headers";

function headerValue(
  headers: ReturnType<typeof buildSecurityHeaders>,
  key: string,
): string | undefined {
  return headers.find((header) => header.key === key)?.value;
}

describe("buildContentSecurityPolicy (S-22)", () => {
  it("memuat direktif wajib MVP", () => {
    const csp = buildContentSecurityPolicy({});

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("report-uri");
  });

  it("menambahkan origin storage pada img-src dan connect-src", () => {
    const csp = buildContentSecurityPolicy({
      storageOrigin: "https://cdn.ruangtumbuh.id",
    });

    expect(csp).toContain(
      "img-src 'self' data: blob: https://cdn.ruangtumbuh.id",
    );
    expect(csp).toContain("connect-src 'self' https://cdn.ruangtumbuh.id");
  });

  it("menambahkan report-uri hanya bila diisi", () => {
    expect(
      buildContentSecurityPolicy({
        cspReportUri: "https://csp.example/report",
      }),
    ).toContain("report-uri https://csp.example/report");
    expect(buildContentSecurityPolicy({ cspReportUri: "  " })).not.toContain(
      "report-uri",
    );
  });
});

describe("buildSecurityHeaders (S-19)", () => {
  it("mengirim header dasar di semua lingkungan", () => {
    const headers = buildSecurityHeaders({ isProduction: false });

    expect(headerValue(headers, "X-Content-Type-Options")).toBe("nosniff");
    expect(headerValue(headers, "X-Frame-Options")).toBe("DENY");
    expect(headerValue(headers, "Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(headerValue(headers, "Permissions-Policy")).toBe(
      "camera=(), microphone=(), geolocation=()",
    );
    expect(
      headerValue(headers, "Content-Security-Policy-Report-Only"),
    ).toContain("default-src 'self'");
  });

  it("tidak mengirim HSTS di luar produksi", () => {
    expect(
      headerValue(
        buildSecurityHeaders({ isProduction: false }),
        "Strict-Transport-Security",
      ),
    ).toBeUndefined();
  });

  it("mengirim HSTS enam bulan di produksi", () => {
    expect(
      headerValue(
        buildSecurityHeaders({ isProduction: true }),
        "Strict-Transport-Security",
      ),
    ).toBe("max-age=15552000; includeSubDomains");
  });
});
