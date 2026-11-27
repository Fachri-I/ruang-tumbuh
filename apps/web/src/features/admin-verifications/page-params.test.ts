import { describe, expect, it } from "vitest";
import {
  ADMIN_VERIFICATION_TABS,
  adminQueueHref,
  adminVerificationHref,
  parseAdminQueuePage,
  parseAdminVerificationTab,
} from "./page-params";

describe("parseAdminVerificationTab", () => {
  it("menerima empat status pengajuan", () => {
    for (const tab of ADMIN_VERIFICATION_TABS) {
      expect(parseAdminVerificationTab(tab.value)).toBe(tab.value);
    }
  });

  it("jatuh ke PENDING untuk nilai kosong atau tidak dikenal", () => {
    expect(parseAdminVerificationTab(undefined)).toBe("PENDING");
    expect(parseAdminVerificationTab("WHO_KNOWS")).toBe("PENDING");
    expect(parseAdminVerificationTab(["APPROVED", "REJECTED"])).toBe(
      "APPROVED",
    );
  });
});

describe("parseAdminQueuePage", () => {
  it("menerima bilangan bulat positif", () => {
    expect(parseAdminQueuePage("3")).toBe(3);
  });

  it("jatuh ke halaman 1 untuk nilai tidak sah", () => {
    expect(parseAdminQueuePage(undefined)).toBe(1);
    expect(parseAdminQueuePage("0")).toBe(1);
    expect(parseAdminQueuePage("-2")).toBe(1);
    expect(parseAdminQueuePage("1.5")).toBe(1);
    expect(parseAdminQueuePage("abc")).toBe(1);
  });
});

describe("adminQueueHref", () => {
  it("tidak menulis parameter bawaan", () => {
    expect(adminQueueHref("PENDING", 1)).toBe("/verifications");
  });

  it("menulis status dan halaman bila bukan bawaan", () => {
    expect(adminQueueHref("REJECTED", 2)).toBe(
      "/verifications?status=REJECTED&page=2",
    );
  });
});

describe("adminVerificationHref", () => {
  it("mengarah ke P-16", () => {
    expect(adminVerificationHref("abc")).toBe("/verifications/abc");
  });
});
