import { describe, expect, it } from "vitest";
import { createAppConfig, resolveHostKind } from "../app-config.js";

const VALID_ENV = {
  JWT_SECRET_PUBLIC: "public-secret-public-secret-123456",
  JWT_SECRET_ADMIN: "admin-secret-admin-secret-1234567",
};

describe("createAppConfig", () => {
  it("membaca konfigurasi dan menormalkan origin", () => {
    const config = createAppConfig({
      ...VALID_ENV,
      ADMIN_HOST: "Admin.Localhost",
      WEB_ORIGIN: "http://localhost:3000/",
      ADMIN_ORIGIN: "http://admin.localhost:3000",
      SESSION_TTL_PUBLIC_DAYS: "7",
      SESSION_TTL_ADMIN_HOURS: "8",
    });

    expect(config.adminHost).toBe("admin.localhost");
    expect(config.webOrigin).toBe("http://localhost:3000");
    expect(config.sessionTtlPublicSeconds).toBe(604800);
    expect(config.sessionTtlAdminSeconds).toBe(28800);
  });

  it("menolak rahasia yang hilang atau kurang dari 32 byte", () => {
    expect(() =>
      createAppConfig({ JWT_SECRET_ADMIN: VALID_ENV.JWT_SECRET_ADMIN }),
    ).toThrow(/JWT_SECRET_PUBLIC/);

    expect(() =>
      createAppConfig({
        JWT_SECRET_PUBLIC: "pendek",
        JWT_SECRET_ADMIN: VALID_ENV.JWT_SECRET_ADMIN,
      }),
    ).toThrow(/JWT_SECRET_PUBLIC/);

    expect(() =>
      createAppConfig({
        JWT_SECRET_PUBLIC: VALID_ENV.JWT_SECRET_PUBLIC,
        JWT_SECRET_ADMIN: "pendek",
      }),
    ).toThrow(/JWT_SECRET_ADMIN/);
  });

  it("menolak rahasia publik dan admin yang sama", () => {
    expect(() =>
      createAppConfig({
        JWT_SECRET_PUBLIC: VALID_ENV.JWT_SECRET_PUBLIC,
        JWT_SECRET_ADMIN: VALID_ENV.JWT_SECRET_PUBLIC,
      }),
    ).toThrow(/berbeda/);
  });

  it("mematikan OpenAPI secara default di production (S-35)", () => {
    const config = createAppConfig({ ...VALID_ENV, NODE_ENV: "production" });

    expect(config.openapiEnabled).toBe(false);
  });

  it("menyalakan OpenAPI secara default di luar production", () => {
    expect(
      createAppConfig({ ...VALID_ENV, NODE_ENV: "development" }).openapiEnabled,
    ).toBe(true);
    expect(
      createAppConfig({ ...VALID_ENV, NODE_ENV: "test" }).openapiEnabled,
    ).toBe(true);
  });

  it("menghormati OPENAPI_ENABLED eksplisit", () => {
    expect(
      createAppConfig({
        ...VALID_ENV,
        NODE_ENV: "production",
        OPENAPI_ENABLED: "true",
      }).openapiEnabled,
    ).toBe(true);

    expect(
      createAppConfig({
        ...VALID_ENV,
        NODE_ENV: "development",
        OPENAPI_ENABLED: "false",
      }).openapiEnabled,
    ).toBe(false);
  });
});

describe("resolveHostKind", () => {
  const config = createAppConfig(VALID_ENV);

  it("mengenali host admin tanpa memedulikan port dan kapitalisasi", () => {
    expect(resolveHostKind("ADMIN.localhost:4000", config)).toBe("admin");
  });

  it("menganggap host lain sebagai publik", () => {
    expect(resolveHostKind("localhost:3000", config)).toBe("public");
    expect(resolveHostKind(undefined, config)).toBe("public");
  });

  it("toleran terhadap ADMIN_HOST berupa URL penuh (mis. kesalahan konfigurasi)", () => {
    const configWithUrl = createAppConfig({
      ...VALID_ENV,
      ADMIN_HOST: "https://admin.ruangtumbuh.id",
    });
    expect(resolveHostKind("admin.ruangtumbuh.id", configWithUrl)).toBe("admin");
    expect(resolveHostKind("admin.ruangtumbuh.id:443", configWithUrl)).toBe("admin");
    expect(resolveHostKind("https://admin.ruangtumbuh.id/", configWithUrl)).toBe("admin");
  });

  it("toleran terhadap ADMIN_HOST berupa URL dengan port/path", () => {
    const configWithUrl = createAppConfig({
      ...VALID_ENV,
      ADMIN_HOST: "http://admin.localhost:3000/admin",
    });
    expect(resolveHostKind("admin.localhost", configWithUrl)).toBe("admin");
    expect(resolveHostKind("admin.localhost:3000", configWithUrl)).toBe("admin");
  });
});
