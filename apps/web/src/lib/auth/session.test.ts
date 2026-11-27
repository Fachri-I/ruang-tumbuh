import type { Account } from "@ruang-tumbuh/shared";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { resolveSession } from "./session";

const ACCOUNT: Account = {
  id: "8f14e45f-ceea-4e8f-9f2b-2a0d6e7b1c11",
  accountType: "STUDENT",
  role: "STUDENT",
  email: "nabila@example.com",
  displayName: "Nabila Rahma",
  emailVerified: true,
  verificationState: null,
  homePath: "/student/registrations",
};

describe("resolveSession", () => {
  it("mengembalikan akun saat loader berhasil", async () => {
    await expect(resolveSession(async () => ACCOUNT)).resolves.toEqual(ACCOUNT);
  });

  it("mengubah 401 UNAUTHENTICATED menjadi null", async () => {
    await expect(
      resolveSession(async () => {
        throw new ApiError(401, "UNAUTHENTICATED", "Silakan masuk");
      }),
    ).resolves.toBeNull();
  });

  it("mengubah 403 FORBIDDEN menjadi null (akun tidak sah di host ini)", async () => {
    await expect(
      resolveSession(async () => {
        throw new ApiError(403, "FORBIDDEN", "Akses ditolak");
      }),
    ).resolves.toBeNull();
  });

  it("melempar galat server agar error boundary menampilkannya", async () => {
    await expect(
      resolveSession(async () => {
        throw new ApiError(500, "INTERNAL_ERROR", "Terjadi kesalahan");
      }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("melempar galat non-API apa adanya", async () => {
    const failure = new TypeError("fetch failed");

    await expect(
      resolveSession(async () => {
        throw failure;
      }),
    ).rejects.toBe(failure);
  });
});
