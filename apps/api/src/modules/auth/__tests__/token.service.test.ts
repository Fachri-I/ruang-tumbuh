import { describe, expect, it } from "vitest";
import {
  EMAIL_VERIFICATION_TTL_MS,
  emailVerificationExpiry,
  generateEmailVerificationToken,
  hashEmailVerificationToken,
} from "../token.service.js";

describe("token verifikasi email", () => {
  it("menghasilkan 32 byte acak dalam bentuk base64url 43 karakter", () => {
    const first = generateEmailVerificationToken();
    const second = generateEmailVerificationToken();

    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(second).not.toBe(first);
  });

  it("menyimpan hash SHA-256 heksadesimal 64 karakter yang deterministik", () => {
    const token = "token-uji";
    const hash = hashEmailVerificationToken(token);

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashEmailVerificationToken(token)).toBe(hash);
    expect(hashEmailVerificationToken(`${token}-lain`)).not.toBe(hash);
  });

  it("menetapkan masa berlaku 24 jam", () => {
    const now = new Date("2026-11-06T00:00:00.000Z");

    expect(emailVerificationExpiry(now).toISOString()).toBe(
      "2026-11-07T00:00:00.000Z",
    );
    expect(EMAIL_VERIFICATION_TTL_MS).toBe(24 * 60 * 60 * 1000);
  });
});
