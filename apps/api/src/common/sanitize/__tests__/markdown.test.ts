import { describe, expect, it } from "vitest";
import { sanitizeMarkdown } from "../markdown.js";

const XSS_CORPUS = [
  `<script>alert('XSS')</script>`,
  `<SCRIPT SRC=//evil.example/x.js></SCRIPT>`,
  `<img src=x onerror=alert(1)>`,
  `<svg/onload=alert(1)>`,
  `<iframe src="javascript:alert(1)"></iframe>`,
  `<object data="javascript:alert(1)"></object>`,
  `<embed src="javascript:alert(1)">`,
  `<a href="javascript:alert(1)">klik</a>`,
  `[klik](javascript:alert(1))`,
  `[klik](JaVaScRiPt:alert(1))`,
  `[klik](java\tscript:alert(1))`,
  `[klik](javascript&#58;alert(1))`,
  `[klik](javascript&colon;alert(1))`,
  `[klik](&#x6a;avascript:alert(1))`,
  `![gambar](data:image/png;base64,AAAA)`,
  `[klik](vbscript:msgbox(1))`,
  `[ref]: javascript:alert(1)`,
  `&lt;script&gt;alert(1)&lt;/script&gt;`,
  `&amp;lt;script&amp;gt;alert(1)&amp;lt;/script&amp;gt;`,
  `<scr<script>ipt>alert(1)</script>`,
];

describe("sanitizeMarkdown", () => {
  it.each(XSS_CORPUS)("membersihkan payload: %s", (payload) => {
    const cleaned = sanitizeMarkdown(payload);

    expect(cleaned).not.toMatch(
      /<(script|style|iframe|object|embed|img|svg|a)\b/i,
    );
    expect(cleaned).not.toMatch(/javascript:/i);
    expect(cleaned).not.toMatch(/vbscript:/i);
    expect(cleaned).not.toMatch(/data:/i);
    expect(cleaned).not.toMatch(/on(error|load)\s*=/i);
  });

  it("membuang blok berbahaya beserta isinya", () => {
    expect(sanitizeMarkdown(`Halo <script>alert(1)</script> dunia`)).toBe(
      "Halo  dunia",
    );
    expect(
      sanitizeMarkdown(`&lt;script&gt;alert(1)&lt;/script&gt;aman`),
    ).toBe("aman");
  });

  it("mengganti tujuan berbahaya dengan # tetapi mempertahankan teks", () => {
    expect(sanitizeMarkdown(`[klik](javascript:alert(1))`)).toBe(
      "[klik](#))",
    );
    expect(sanitizeMarkdown(`![gambar](data:image/png;base64,AAAA)`)).toBe(
      "![gambar](#)",
    );
    expect(sanitizeMarkdown(`[ref]: javascript:alert(1)`)).toBe("[ref]: #");
  });

  it("tidak mengubah Markdown wajar", () => {
    const markdown = [
      "# Judul Acara",
      "",
      "- satu",
      "- dua",
      "",
      "**tebal** dan [tautan](https://example.com)",
      "",
      "| a | b |",
      "|---|---|",
      "| 1 | 2 |",
      "",
      "Hubungi [panitia](mailto:panitia@example.com).",
    ].join("\n");

    expect(sanitizeMarkdown(markdown)).toBe(markdown);
  });

  it("mempertahankan tautan relatif dan jangkar", () => {
    expect(sanitizeMarkdown("[atas](#bagian) [relatif](/events)")).toBe(
      "[atas](#bagian) [relatif](/events)",
    );
  });

  it("menormalkan newline dan membatasi 10.000 karakter", () => {
    expect(sanitizeMarkdown("a\r\nb\rc")).toBe("a\nb\nc");
    expect(sanitizeMarkdown("a".repeat(20_000))).toHaveLength(10_000);
  });

  it("mengembalikan string kosong untuk input kosong", () => {
    expect(sanitizeMarkdown("")).toBe("");
  });
});
