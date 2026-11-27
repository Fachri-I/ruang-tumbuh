import { describe, expect, it } from "vitest";
import { decodeJwtPayload, peekAccountType } from "./jwt-peek";

function toBase64Url(value: unknown): string {
  return Buffer.from(JSON.stringify(value))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function makeToken(payload: unknown): string {
  return `${toBase64Url({ alg: "HS256", typ: "JWT" })}.${toBase64Url(payload)}.signature`;
}

describe("jwt-peek", () => {
  it("membaca payload base64url tanpa verifikasi tanda tangan", () => {
    const payload = { sub: "acc-1", account_type: "STUDENT", exp: 1 };

    expect(decodeJwtPayload(makeToken(payload))).toEqual(payload);
  });

  it("mengembalikan null untuk token tanpa segmen payload", () => {
    expect(decodeJwtPayload("")).toBeNull();
    expect(decodeJwtPayload("header")).toBeNull();
    expect(decodeJwtPayload("header.")).toBeNull();
  });

  it("mengembalikan null untuk payload yang bukan JSON", () => {
    expect(decodeJwtPayload("a.bm90LWpzb24.c")).toBeNull();
  });

  it("mengenali jenis akun dari klaim account_type", () => {
    expect(peekAccountType(makeToken({ account_type: "STUDENT" }))).toBe(
      "STUDENT",
    );
    expect(peekAccountType(makeToken({ account_type: "ORGANIZER" }))).toBe(
      "ORGANIZER",
    );
    expect(peekAccountType(makeToken({ account_type: "ADMIN" }))).toBe("ADMIN");
  });

  it("mengembalikan null untuk klaim yang tidak dikenal atau hilang", () => {
    expect(
      peekAccountType(makeToken({ account_type: "SUPER_ADMIN" })),
    ).toBeNull();
    expect(peekAccountType(makeToken({}))).toBeNull();
    expect(peekAccountType(makeToken({ account_type: 1 }))).toBeNull();
    expect(peekAccountType("bukan-token")).toBeNull();
  });
});
