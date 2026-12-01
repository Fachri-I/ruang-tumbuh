import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getServerEnv,
  getProxyEnv,
  resetServerEnvCache,
  resetProxyEnvCache,
} from "@/lib/env";

beforeEach(() => {
  resetServerEnvCache();
  resetProxyEnvCache();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnvCache();
  resetProxyEnvCache();
});

describe("getServerEnv", () => {
  it("memakai nilai bawaan pengembangan saat env tidak diisi", () => {
    vi.stubEnv("API_INTERNAL_URL", undefined);
    vi.stubEnv("ADMIN_HOST", undefined);
    vi.stubEnv("WEB_URL", undefined);

    expect(getServerEnv()).toEqual({
      NODE_ENV: "test",
      API_INTERNAL_URL: "http://localhost:4000",
      ADMIN_HOST: "admin.localhost",
      WEB_URL: "http://localhost:3002",
    });
  });

  it("membaca API_INTERNAL_URL, ADMIN_HOST, dan WEB_URL dari env", () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api.internal:4000");
    vi.stubEnv("ADMIN_HOST", "admin.ruangtumbuh.test");
    vi.stubEnv("WEB_URL", "https://ruangtumbuh.test");

    expect(getServerEnv()).toMatchObject({
      API_INTERNAL_URL: "http://api.internal:4000",
      ADMIN_HOST: "admin.ruangtumbuh.test",
      WEB_URL: "https://ruangtumbuh.test",
    });
  });

  it("menolak API_INTERNAL_URL yang bukan URL", () => {
    vi.stubEnv("API_INTERNAL_URL", "bukan-url");

    expect(() => getServerEnv()).toThrow();
  });
});

describe("getProxyEnv", () => {
  it("memakai nilai bawaan pengembangan saat env tidak diisi", () => {
    vi.stubEnv("ADMIN_HOST", undefined);
    vi.stubEnv("COOKIE_NAME_PUBLIC", undefined);
    vi.stubEnv("COOKIE_NAME_ADMIN", undefined);
    vi.stubEnv("MAINTENANCE_MODE", undefined);

    expect(getProxyEnv()).toEqual({
      ADMIN_HOST: "admin.localhost",
      ADMIN_ORIGIN: undefined,
      COOKIE_NAME_PUBLIC: "rt_session",
      COOKIE_NAME_ADMIN: "rt_admin",
      MAINTENANCE_MODE: false,
    });
  });

  it("membaca ADMIN_ORIGIN dari env", () => {
    vi.stubEnv("ADMIN_ORIGIN", "https://admin.ruangtumbuh.test");
    vi.stubEnv("ADMIN_HOST", "admin.ruangtumbuh.test");

    expect(getProxyEnv().ADMIN_ORIGIN).toBe("https://admin.ruangtumbuh.test");
  });

  it("menolak ADMIN_ORIGIN yang bukan URL", () => {
    vi.stubEnv("ADMIN_ORIGIN", "bukan-url");

    expect(() => getProxyEnv()).toThrow();
  });
});
