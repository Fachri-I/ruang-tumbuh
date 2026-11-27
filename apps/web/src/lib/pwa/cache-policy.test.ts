import { describe, expect, it } from "vitest";
import {
  API_PREFIX,
  EVENTS_API_PREFIX,
  EVENTS_CACHE_MAX_AGE_SECONDS,
  EVENTS_CACHE_MAX_ENTRIES,
  EVENTS_CACHE_NAME,
  isApiRequest,
  isEventsApiRequest,
  isNavigationRequest,
  OFFLINE_PAGE_URL,
} from "./cache-policy";

function url(pathname: string): URL {
  return new URL(pathname, "https://ruangtumbuh.test");
}

describe("isEventsApiRequest", () => {
  it("menerima GET katalog dan detail acara publik", () => {
    expect(isEventsApiRequest(url("/api/v1/events"))).toBe(true);
    expect(isEventsApiRequest(url("/api/v1/events?page=2"))).toBe(true);
    expect(isEventsApiRequest(url("/api/v1/events/abc"))).toBe(true);
    expect(isEventsApiRequest(url(EVENTS_API_PREFIX))).toBe(true);
  });

  it("menolak mutasi dan path yang hanya berawalan sama", () => {
    expect(isEventsApiRequest(url("/api/v1/events"), "POST")).toBe(false);
    expect(isEventsApiRequest(url("/api/v1/events/abc"), "DELETE")).toBe(false);
    expect(isEventsApiRequest(url("/api/v1/events-archive"))).toBe(false);
    expect(isEventsApiRequest(url("/api/v1/organizer/events"))).toBe(false);
  });
});

describe("isApiRequest", () => {
  it("mencakup seluruh API versi 1", () => {
    expect(isApiRequest(url("/api/v1"))).toBe(true);
    expect(isApiRequest(url("/api/v1/events"))).toBe(true);
    expect(isApiRequest(url("/api/v1/student/registrations"))).toBe(true);
    expect(isApiRequest(url(API_PREFIX))).toBe(true);
  });

  it("tidak mencakup halaman web atau versi API lain", () => {
    expect(isApiRequest(url("/"))).toBe(false);
    expect(isApiRequest(url("/events/abc"))).toBe(false);
    expect(isApiRequest(url("/api/v2/events"))).toBe(false);
  });
});

describe("isNavigationRequest", () => {
  it("mengenali navigasi dokumen", () => {
    expect(isNavigationRequest({ mode: "navigate" })).toBe(true);
    expect(isNavigationRequest({ destination: "document" })).toBe(true);
  });

  it("tidak menganggap fetch API/RSC sebagai navigasi", () => {
    expect(isNavigationRequest({ mode: "cors", destination: "" })).toBe(false);
    expect(isNavigationRequest({ mode: "same-origin" })).toBe(false);
  });
});

describe("konstanta cache", () => {
  it("memakai jendela 60 detik dan batas entri halaman katalog", () => {
    expect(EVENTS_CACHE_NAME).toBe("ruang-tumbuh-events");
    expect(EVENTS_CACHE_MAX_AGE_SECONDS).toBe(60);
    expect(EVENTS_CACHE_MAX_ENTRIES).toBe(24);
    expect(OFFLINE_PAGE_URL).toBe("/~offline");
  });
});
