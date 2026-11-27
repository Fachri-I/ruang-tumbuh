import { describe, expect, it } from "vitest";
import { safeRedirect } from "./safe-redirect";

const FALLBACK = "/student/registrations";

describe("safeRedirect (S-17)", () => {
  it("memakai fallback saat next kosong", () => {
    expect(safeRedirect(undefined, FALLBACK)).toBe(FALLBACK);
    expect(safeRedirect(null, FALLBACK)).toBe(FALLBACK);
    expect(safeRedirect("", FALLBACK)).toBe(FALLBACK);
  });

  it("menolak path tanpa awalan garis miring", () => {
    expect(safeRedirect("events/1", FALLBACK)).toBe(FALLBACK);
    expect(safeRedirect("https://evil.example", FALLBACK)).toBe(FALLBACK);
    expect(safeRedirect("javascript:alert(1)", FALLBACK)).toBe(FALLBACK);
  });

  it("menolak protokol-relatif, backslash, dan host ganda", () => {
    expect(safeRedirect("//evil.example", FALLBACK)).toBe(FALLBACK);
    expect(safeRedirect("///evil.example", FALLBACK)).toBe(FALLBACK);
    expect(safeRedirect("/\\evil.example", FALLBACK)).toBe(FALLBACK);
    expect(safeRedirect("/events\\1", FALLBACK)).toBe(FALLBACK);
  });

  it("menolak rute autentikasi agar tidak terjadi pengalihan berulang", () => {
    for (const route of [
      "/login",
      "/login?next=/events/1",
      "/signup",
      "/forgot-password",
      "/reset-password",
      "/verify-email",
    ]) {
      expect(safeRedirect(route, FALLBACK)).toBe(FALLBACK);
    }
  });

  it("menerima path relatif yang sah beserta query", () => {
    expect(safeRedirect("/events/abc", FALLBACK)).toBe("/events/abc");
    expect(safeRedirect("/events/abc?tab=info", FALLBACK)).toBe(
      "/events/abc?tab=info",
    );
    expect(safeRedirect("/organizer/events/new", FALLBACK)).toBe(
      "/organizer/events/new",
    );
  });

  it("tidak salah menolak path yang hanya berawalan nama rute auth", () => {
    expect(safeRedirect("/loginfoo", FALLBACK)).toBe("/loginfoo");
    expect(safeRedirect("/signup-guide", FALLBACK)).toBe("/signup-guide");
  });
});
