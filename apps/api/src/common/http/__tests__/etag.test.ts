import { describe, expect, it } from "vitest";
import {
  computeEtag,
  etagFromJson,
  matchesIfNoneMatch,
} from "../etag.js";

describe("ETag", () => {
  it("menghasilkan ETag kuat yang deterministik dari isi respons", () => {
    const payload = { data: [{ id: "1" }], meta: { page: 1 } };

    const first = computeEtag(payload);
    const second = computeEtag({ data: [{ id: "1" }], meta: { page: 1 } });

    expect(first).toBe(second);
    expect(first).toMatch(/^"[A-Za-z0-9_-]+"$/);
  });

  it("berubah saat isi respons berubah", () => {
    expect(computeEtag({ data: [1] })).not.toBe(computeEtag({ data: [2] }));
  });

  it("etagFromJson memakai JSON yang sama dengan yang dikirim", () => {
    expect(etagFromJson('{"data":[]}')).toBe(
      computeEtag({ data: [] }),
    );
  });

  it("mencocokkan If-None-Match persis, lemah, daftar, dan bintang", () => {
    const etag = computeEtag({ data: [] });

    expect(matchesIfNoneMatch(etag, etag)).toBe(true);
    expect(matchesIfNoneMatch(`W/${etag}`, etag)).toBe(true);
    expect(matchesIfNoneMatch(`"lain", ${etag}`, etag)).toBe(true);
    expect(matchesIfNoneMatch("*", etag)).toBe(true);
    expect(matchesIfNoneMatch('"lain"', etag)).toBe(false);
    expect(matchesIfNoneMatch(undefined, etag)).toBe(false);
  });
});
