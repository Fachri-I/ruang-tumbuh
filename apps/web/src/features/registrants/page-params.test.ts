import { describe, expect, it } from "vitest";
import {
  REGISTRANT_TABS,
  parseRegistrantPage,
  parseRegistrantTab,
  registrantHref,
  registrantTabLabel,
} from "./page-params";

describe("parseRegistrantTab", () => {
  it("menerima nilai status yang dikenal", () => {
    expect(parseRegistrantTab("PENDING")).toBe("PENDING");
    expect(parseRegistrantTab(["REGISTERED"])).toBe("REGISTERED");
  });

  it("jatuh ke Semua untuk nilai kosong atau tidak dikenal", () => {
    expect(parseRegistrantTab(undefined)).toBe("all");
    expect(parseRegistrantTab("")).toBe("all");
    expect(parseRegistrantTab("ATTENDED")).toBe("all");
    expect(parseRegistrantTab("pending")).toBe("all");
  });
});

describe("parseRegistrantPage", () => {
  it("menerima bilangan bulat positif", () => {
    expect(parseRegistrantPage("3")).toBe(3);
    expect(parseRegistrantPage(["2"])).toBe(2);
  });

  it("jatuh ke halaman 1 untuk nilai tidak sah", () => {
    expect(parseRegistrantPage(undefined)).toBe(1);
    expect(parseRegistrantPage("0")).toBe(1);
    expect(parseRegistrantPage("-2")).toBe(1);
    expect(parseRegistrantPage("1.5")).toBe(1);
    expect(parseRegistrantPage("abc")).toBe(1);
  });
});

describe("registrantHref", () => {
  const base = "/organizer/events/abc/registrations";

  it("menghilangkan parameter bawaan", () => {
    expect(registrantHref("abc", "all")).toBe(base);
    expect(registrantHref("abc", "all", 1)).toBe(base);
  });

  it("menulis status dan halaman bila bukan bawaan", () => {
    expect(registrantHref("abc", "PENDING")).toBe(`${base}?status=PENDING`);
    expect(registrantHref("abc", "all", 2)).toBe(`${base}?page=2`);
    expect(registrantHref("abc", "REJECTED", 3)).toBe(
      `${base}?status=REJECTED&page=3`,
    );
  });
});

describe("registrantTabLabel", () => {
  it("membedakan Diterima dan Terdaftar menurut seleksi", () => {
    expect(registrantTabLabel("REGISTERED", true)).toBe("Diterima");
    expect(registrantTabLabel("REGISTERED", false)).toBe("Terdaftar");
  });

  it("memakai label tab lain apa adanya", () => {
    for (const tab of REGISTRANT_TABS) {
      expect(registrantTabLabel(tab.value, true)).toBe(tab.label);
    }
  });
});
