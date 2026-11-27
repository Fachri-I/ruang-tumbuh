import { describe, expect, it } from "vitest";
import {
  parseRegistrationPage,
  parseRegistrationTab,
  registrationHref,
} from "./page-params";

describe("parameter P-08", () => {
  it("menerima tab yang dikenal dan jatuh ke semua untuk nilai lain", () => {
    expect(parseRegistrationTab("PENDING")).toBe("PENDING");
    expect(parseRegistrationTab("REGISTERED")).toBe("REGISTERED");
    expect(parseRegistrationTab("SEMUA")).toBe("all");
    expect(parseRegistrationTab(undefined)).toBe("all");
  });

  it("hanya menerima halaman bilangan bulat positif", () => {
    expect(parseRegistrationPage("3")).toBe(3);
    expect(parseRegistrationPage("0")).toBe(1);
    expect(parseRegistrationPage("-2")).toBe(1);
    expect(parseRegistrationPage("1.5")).toBe(1);
    expect(parseRegistrationPage("dua")).toBe(1);
    expect(parseRegistrationPage(undefined)).toBe(1);
  });

  it("tidak menulis parameter bawaan pada URL", () => {
    expect(registrationHref("all")).toBe("/student/registrations");
    expect(registrationHref("all", 1)).toBe("/student/registrations");
    expect(registrationHref("PENDING")).toBe(
      "/student/registrations?status=PENDING",
    );
    expect(registrationHref("PENDING", 2)).toBe(
      "/student/registrations?status=PENDING&page=2",
    );
    expect(registrationHref("all", 2)).toBe("/student/registrations?page=2");
  });
});
