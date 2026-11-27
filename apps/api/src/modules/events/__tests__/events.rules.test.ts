import { describe, expect, it } from "vitest";
import {
  assertCancellable,
  assertComplete,
  assertCrossFields,
  assertDeletable,
  assertEditable,
  assertPublishable,
  toEventColumns,
} from "../events.rules.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-11-01T00:00:00.000Z");
const FUTURE = new Date(NOW.getTime() + 10 * DAY);
const EARLIER = new Date(NOW.getTime() + 5 * DAY);
const PAST = new Date(NOW.getTime() - 1 * DAY);

function errorFrom(fn: () => void): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }

  throw new Error("Fungsi seharusnya melempar galat.");
}

function completeEvent() {
  return {
    title: "Seminar Karier",
    category: "SEMINAR",
    location: "Aula Kampus 3",
    description: "Deskripsi aman.",
    eventDate: FUTURE,
    registrationDeadline: EARLIER,
    maxQuota: 100,
  };
}

describe("events rules", () => {
  it("A-27 mengunci CANCELLED dan PUBLISHED yang sudah ENDED", () => {
    expect(
      errorFrom(() =>
        assertEditable({ status: "CANCELLED", eventDate: FUTURE }, NOW),
      ),
    ).toMatchObject({ code: "EVENT_NOT_EDITABLE" });

    expect(
      errorFrom(() =>
        assertEditable({ status: "PUBLISHED", eventDate: PAST }, NOW),
      ),
    ).toMatchObject({ code: "EVENT_NOT_EDITABLE" });

    expect(() =>
      assertEditable({ status: "DRAFT", eventDate: null }, NOW),
    ).not.toThrow();

    expect(() =>
      assertEditable({ status: "PUBLISHED", eventDate: FUTURE }, NOW),
    ).not.toThrow();
  });

  it("A-30 hanya mengizinkan DRAFT", () => {
    expect(() => assertDeletable("DRAFT")).not.toThrow();
    expect(errorFrom(() => assertDeletable("PUBLISHED"))).toMatchObject({
      code: "EVENT_NOT_DELETABLE",
    });
    expect(errorFrom(() => assertDeletable("CANCELLED"))).toMatchObject({
      code: "EVENT_NOT_DELETABLE",
    });
  });

  it("A-29 hanya mengizinkan PUBLISHED yang belum ENDED", () => {
    expect(() =>
      assertCancellable({ status: "PUBLISHED", eventDate: FUTURE }, NOW),
    ).not.toThrow();

    for (const status of ["DRAFT", "CANCELLED"] as const) {
      expect(
        errorFrom(() => assertCancellable({ status, eventDate: FUTURE }, NOW)),
      ).toMatchObject({ code: "EVENT_NOT_EDITABLE", httpStatus: 409 });
    }

    expect(
      errorFrom(() =>
        assertCancellable({ status: "PUBLISHED", eventDate: PAST }, NOW),
      ),
    ).toMatchObject({ code: "EVENT_NOT_EDITABLE" });

    expect(
      errorFrom(() =>
        assertCancellable({ status: "PUBLISHED", eventDate: NOW }, NOW),
      ),
    ).toMatchObject({ code: "EVENT_NOT_EDITABLE" });
  });

  it("A-28 melaporkan setiap field wajib yang kosong", () => {
    const error = errorFrom(() =>
      assertComplete({
        title: " ",
        category: null,
        location: null,
        description: "",
        eventDate: null,
        registrationDeadline: null,
        maxQuota: null,
      }),
    );

    expect(error).toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
      details: expect.arrayContaining([
        expect.objectContaining({ field: "title", code: "EVENT_INCOMPLETE" }),
        expect.objectContaining({ field: "category", code: "EVENT_INCOMPLETE" }),
        expect.objectContaining({
          field: "description",
          code: "EVENT_INCOMPLETE",
        }),
        expect.objectContaining({ field: "maxQuota", code: "EVENT_INCOMPLETE" }),
      ]),
    });

    expect(() => assertComplete(completeEvent())).not.toThrow();
  });

  it("A-27 hanya memeriksa DATE_IN_PAST untuk field tanggal yang diubah", () => {
    expect(() =>
      assertCrossFields(
        { eventDate: FUTURE, registrationDeadline: PAST },
        { title: "Judul baru" },
        NOW,
      ),
    ).not.toThrow();

    expect(
      errorFrom(() =>
        assertCrossFields(
          { eventDate: FUTURE, registrationDeadline: PAST },
          { registrationDeadline: PAST },
          NOW,
        ),
      ),
    ).toMatchObject({
      details: expect.arrayContaining([
        expect.objectContaining({
          field: "registrationDeadline",
          code: "DATE_IN_PAST",
        }),
      ]),
    });

    const laterThanEvent = new Date(FUTURE.getTime() + DAY);

    expect(
      errorFrom(() =>
        assertCrossFields(
          { eventDate: FUTURE, registrationDeadline: laterThanEvent },
          { registrationDeadline: laterThanEvent },
          NOW,
        ),
      ),
    ).toMatchObject({
      details: expect.arrayContaining([
        expect.objectContaining({ code: "DEADLINE_AFTER_EVENT" }),
      ]),
    });
  });

  it("A-28 menolak tanggal yang sudah lewat saat terbit", () => {
    expect(
      errorFrom(() =>
        assertPublishable(
          { ...completeEvent(), eventDate: PAST, registrationDeadline: PAST },
          NOW,
        ),
      ),
    ).toMatchObject({
      details: expect.arrayContaining([
        expect.objectContaining({ field: "eventDate", code: "DATE_IN_PAST" }),
        expect.objectContaining({
          field: "registrationDeadline",
          code: "DATE_IN_PAST",
        }),
      ]),
    });

    expect(() => assertPublishable(completeEvent(), NOW)).not.toThrow();
  });

  it("S-11 memetakan kolom secara eksplisit", () => {
    const columns = toEventColumns({
      title: "Judul baru",
      category: null,
      maxQuota: 50,
    });

    expect(columns).toEqual({
      title: "Judul baru",
      category: null,
      maxQuota: 50,
    });
    expect(columns).not.toHaveProperty("organizerId");
    expect(columns).not.toHaveProperty("status");
  });
});
