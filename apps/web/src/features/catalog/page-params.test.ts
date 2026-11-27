import { describe, expect, it } from "vitest";
import { parseCatalogPage } from "./page-params";

describe("parseCatalogPage", () => {
  it("memakai halaman 1 bila query kosong", () => {
    expect(parseCatalogPage(undefined)).toBe(1);
    expect(parseCatalogPage("")).toBe(1);
  });

  it("menerima bilangan bulat positif", () => {
    expect(parseCatalogPage("1")).toBe(1);
    expect(parseCatalogPage("12")).toBe(12);
    expect(parseCatalogPage(["3", "4"])).toBe(3);
  });

  it("menolak nilai tidak sah dan kembali ke halaman 1", () => {
    expect(parseCatalogPage("0")).toBe(1);
    expect(parseCatalogPage("-2")).toBe(1);
    expect(parseCatalogPage("1.5")).toBe(1);
    expect(parseCatalogPage("dua")).toBe(1);
    expect(parseCatalogPage("999999999999999999999")).toBe(1);
  });
});
