import { describe, expect, it } from "vitest";
import { isDeepEqual } from "../deep-equal.js";

describe("isDeepEqual", () => {
  it("menganggap dua skema form identik sebagai sama", () => {
    const left = [
      {
        field: "motivasi",
        label: "Motivasi",
        type: "textarea",
        required: true,
        options: null,
      },
    ];
    const right = [
      {
        field: "motivasi",
        label: "Motivasi",
        type: "textarea",
        required: true,
        options: null,
      },
    ];

    expect(isDeepEqual(left, right)).toBe(true);
  });

  it("mendeteksi perubahan pada nilai bersarang dan urutan array", () => {
    expect(
      isDeepEqual(
        [{ field: "a", options: ["x", "y"] }],
        [{ field: "a", options: ["y", "x"] }],
      ),
    ).toBe(false);
    expect(isDeepEqual({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(isDeepEqual([1, 2], [1, 2, 3])).toBe(false);
  });

  it("menangani nilai primitif dan null", () => {
    expect(isDeepEqual(null, null)).toBe(true);
    expect(isDeepEqual(null, {})).toBe(false);
    expect(isDeepEqual("a", "a")).toBe(true);
    expect(isDeepEqual(0, false)).toBe(false);
    expect(isDeepEqual(NaN, NaN)).toBe(true);
  });
});
