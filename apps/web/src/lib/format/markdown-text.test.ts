import { describe, expect, it } from "vitest";
import { toPlainText } from "./markdown-text";

describe("toPlainText", () => {
  it("membuang penanda Markdown dan HTML", () => {
    const source =
      "## Seminar\n\nIkuti **seminar** ini di [Aula](https://example.com).\n\n- Sesi tanya jawab\n- Studi kasus\n\n<script>alert('x')</script>";

    expect(toPlainText(source)).toBe(
      "Seminar Ikuti seminar ini di Aula. Sesi tanya jawab Studi kasus alert('x')",
    );
  });

  it("merapikan spasi dan baris kosong", () => {
    expect(toPlainText("  Baris   pertama.\n\n\nBaris kedua.  ")).toBe(
      "Baris pertama. Baris kedua.",
    );
  });

  it("memotong pada 160 karakter tanpa memotong spasi di ujung", () => {
    const result = toPlainText("kata ".repeat(60));

    expect(result.length).toBeLessThanOrEqual(160);
    expect(result.endsWith(" ")).toBe(false);
    expect(result).toBe("kata ".repeat(32).trimEnd());
  });

  it("mengembalikan string kosong untuk deskripsi kosong", () => {
    expect(toPlainText("   ")).toBe("");
  });
});
