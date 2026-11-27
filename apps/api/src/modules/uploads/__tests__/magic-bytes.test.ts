import { describe, expect, it } from "vitest";
import { matchesMagicBytes } from "../magic-bytes.js";

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

describe("matchesMagicBytes", () => {
  it("mengenali tanda tangan berkas yang diizinkan", () => {
    expect(matchesMagicBytes("application/pdf", PDF)).toBe(true);
    expect(matchesMagicBytes("image/png", PNG)).toBe(true);
    expect(matchesMagicBytes("image/jpeg", JPEG)).toBe(true);
    expect(matchesMagicBytes("image/webp", WEBP)).toBe(true);
  });

  it("menolak isi yang tidak cocok dengan MIME yang dinyatakan", () => {
    expect(matchesMagicBytes("application/pdf", PNG)).toBe(false);
    expect(matchesMagicBytes("image/png", PDF)).toBe(false);
    expect(matchesMagicBytes("image/jpeg", PNG)).toBe(false);
    expect(matchesMagicBytes("image/webp", JPEG)).toBe(false);
  });

  it("menolak RIFF yang bukan WebP (mis. WAV) dan MIME di luar daftar putih", () => {
    const wav = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
    ]);

    expect(matchesMagicBytes("image/webp", wav)).toBe(false);
    expect(matchesMagicBytes("image/svg+xml", PNG)).toBe(false);
    expect(matchesMagicBytes("text/html", PDF)).toBe(false);
  });

  it("menolak berkas yang lebih pendek dari tanda tangan", () => {
    expect(matchesMagicBytes("application/pdf", new Uint8Array([0x25]))).toBe(
      false,
    );
    expect(matchesMagicBytes("image/png", new Uint8Array(0))).toBe(false);
    expect(matchesMagicBytes("image/webp", new Uint8Array(8))).toBe(false);
  });
});
