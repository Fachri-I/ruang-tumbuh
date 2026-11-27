import { describe, expect, it } from "vitest";
import {
  ORGANIZER_EVENTS_TABS,
  organizerEventsHref,
  parseOrganizerEventsPage,
  parseOrganizerEventsTab,
} from "./page-params";

describe("page-params P-12", () => {
  it("membaca tab dan halaman yang sah", () => {
    expect(parseOrganizerEventsTab("draft")).toBe("draft");
    expect(parseOrganizerEventsTab(["open"])).toBe("open");
    expect(parseOrganizerEventsPage("3")).toBe(3);
  });

  it("jatuh ke Semua dan halaman 1 untuk nilai tidak sah", () => {
    expect(parseOrganizerEventsTab(undefined)).toBe("all");
    expect(parseOrganizerEventsTab("arsip")).toBe("all");
    expect(parseOrganizerEventsPage("0")).toBe(1);
    expect(parseOrganizerEventsPage("-2")).toBe(1);
    expect(parseOrganizerEventsPage("satu")).toBe(1);
  });

  it("menulis URL tanpa parameter bawaan", () => {
    expect(organizerEventsHref("all", 1)).toBe("/organizer/events");
    expect(organizerEventsHref("cancelled")).toBe(
      "/organizer/events?tab=cancelled",
    );
    expect(organizerEventsHref("open", 2)).toBe(
      "/organizer/events?tab=open&page=2",
    );
  });

  it("menyediakan label untuk seluruh tab kontrak A-24", () => {
    expect(ORGANIZER_EVENTS_TABS.map((tab) => tab.value)).toEqual([
      "all",
      "draft",
      "open",
      "closed",
      "ended",
      "cancelled",
    ]);
  });
});
