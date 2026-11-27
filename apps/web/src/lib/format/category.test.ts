import { describe, expect, it } from "vitest";
import {
  CATEGORY_BADGE_CLASS,
  CATEGORY_GRADIENT_CLASS,
  CATEGORY_LABELS,
} from "./category";

describe("kategori acara", () => {
  it("memakai label Bahasa Indonesia", () => {
    expect(CATEGORY_LABELS).toEqual({
      SEMINAR: "Seminar",
      WORKSHOP: "Workshop",
      KEPANITIAAN: "Kepanitiaan",
      LAINNYA: "Lainnya",
    });
  });

  it("memakai kelas token, bukan warna heks mentah", () => {
    for (const category of Object.keys(CATEGORY_LABELS) as Array<
      keyof typeof CATEGORY_LABELS
    >) {
      expect(CATEGORY_BADGE_CLASS[category]).toContain(`cat-`);
      expect(CATEGORY_GRADIENT_CLASS[category]).toContain(`cat-`);
      expect(CATEGORY_BADGE_CLASS[category]).not.toMatch(/#[0-9a-f]{3,8}/i);
      expect(CATEGORY_GRADIENT_CLASS[category]).not.toMatch(/#[0-9a-f]{3,8}/i);
    }
  });
});
