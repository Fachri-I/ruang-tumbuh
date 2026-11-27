import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getServerEnv, resetServerEnvCache } from "@/lib/env";

beforeEach(() => {
  resetServerEnvCache();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnvCache();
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
      WEB_URL: "http://localhost:3000",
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
