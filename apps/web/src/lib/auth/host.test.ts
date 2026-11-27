import { describe, expect, it } from "vitest";
import { requestHost, resolveHostKind } from "./host";

function headers(values: Record<string, string>): Headers {
  return new Headers(values);
}

describe("requestHost", () => {
  it("memakai x-forwarded-host lebih dulu dan membuang port", () => {
    const result = requestHost(
      headers({
        host: "localhost:3000",
        "x-forwarded-host": "Admin.LocalHost:3000",
      }),
    );

    expect(result).toBe("admin.localhost");
  });

  it("memakai entri pertama bila x-forwarded-host berisi daftar", () => {
    expect(
      requestHost(
        headers({ "x-forwarded-host": "admin.ruangtumbuh.id, proxy.internal" }),
      ),
    ).toBe("admin.ruangtumbuh.id");
  });

  it("jatuh ke header host dan membuang titik akhir", () => {
    expect(requestHost(headers({ host: "ruangtumbuh.id.:3000" }))).toBe(
      "ruangtumbuh.id",
    );
  });

  it("mengembalikan string kosong tanpa header host", () => {
    expect(requestHost(headers({}))).toBe("");
  });
});

describe("resolveHostKind", () => {
  it("membedakan host admin dari host publik", () => {
    expect(resolveHostKind("admin.localhost", "admin.localhost")).toBe("admin");
    expect(resolveHostKind("localhost", "admin.localhost")).toBe("public");
    expect(
      resolveHostKind("admin.localhost.evil.example", "admin.localhost"),
    ).toBe("public");
  });

  it("menormalkan port dan huruf besar pada ADMIN_HOST", () => {
    expect(resolveHostKind("admin.localhost", "Admin.LocalHost:3000")).toBe(
      "admin",
    );
    expect(resolveHostKind("admin.localhost", "admin.localhost.")).toBe(
      "admin",
    );
  });
});
