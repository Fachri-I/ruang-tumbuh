import { describe, expect, it } from "vitest";
import {
  ORGANIZER_EVENT_TABS,
  deriveDisplayStatus,
  deriveVerificationState,
  tabCondition,
} from "../../index.js";

const NOW = new Date("2026-11-06T12:00:00.000Z");

describe("deriveDisplayStatus", () => {
  it("mengembalikan CANCELLED tanpa melihat tanggal", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "CANCELLED",
          eventDate: "2026-11-01T00:00:00.000Z",
          registrationDeadline: "2026-10-01T00:00:00.000Z",
          currentRegistered: 100,
        },
        NOW,
      ),
    ).toBe("CANCELLED");
  });

  it("mengembalikan DRAFT walau kuota sudah penuh", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "DRAFT",
          eventDate: "2026-12-01T00:00:00.000Z",
          maxQuota: 10,
          currentRegistered: 10,
        },
        NOW,
      ),
    ).toBe("DRAFT");
  });

  it("mengembalikan ENDED saat sekarang sama dengan tanggal acara", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "PUBLISHED",
          eventDate: NOW.toISOString(),
          registrationDeadline: "2026-11-01T00:00:00.000Z",
          maxQuota: 10,
          currentRegistered: 10,
        },
        NOW,
      ),
    ).toBe("ENDED");
  });

  it("mengembalikan ENDED bila tanggal acara sudah lewat", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "PUBLISHED",
          eventDate: "2026-11-06T11:59:59.000Z",
          currentRegistered: 0,
        },
        NOW,
      ),
    ).toBe("ENDED");
  });

  it("mendahulukan ENDED dibanding REGISTRATION_CLOSED dan QUOTA_FULL", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "PUBLISHED",
          eventDate: "2026-11-06T11:00:00.000Z",
          registrationDeadline: "2026-11-06T10:00:00.000Z",
          maxQuota: 1,
          currentRegistered: 1,
        },
        NOW,
      ),
    ).toBe("ENDED");
  });

  it("mengembalikan REGISTRATION_CLOSED saat sekarang sama dengan batas pendaftaran", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "PUBLISHED",
          eventDate: "2026-12-01T00:00:00.000Z",
          registrationDeadline: NOW.toISOString(),
          currentRegistered: 0,
        },
        NOW,
      ),
    ).toBe("REGISTRATION_CLOSED");
  });

  it("mendahulukan REGISTRATION_CLOSED dibanding QUOTA_FULL", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "PUBLISHED",
          eventDate: "2026-12-01T00:00:00.000Z",
          registrationDeadline: "2026-11-06T11:00:00.000Z",
          maxQuota: 5,
          currentRegistered: 5,
        },
        NOW,
      ),
    ).toBe("REGISTRATION_CLOSED");
  });

  it("mengembalikan QUOTA_FULL saat jumlah terdaftar sama dengan kuota", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "PUBLISHED",
          eventDate: "2026-12-01T00:00:00.000Z",
          registrationDeadline: "2026-11-20T00:00:00.000Z",
          maxQuota: 25,
          currentRegistered: 25,
        },
        NOW,
      ),
    ).toBe("QUOTA_FULL");
  });

  it("mengembalikan QUOTA_FULL saat jumlah terdaftar melebihi kuota", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "PUBLISHED",
          eventDate: "2026-12-01T00:00:00.000Z",
          maxQuota: 25,
          currentRegistered: 26,
        },
        NOW,
      ),
    ).toBe("QUOTA_FULL");
  });

  it("mengembalikan OPEN saat masih di bawah kuota", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "PUBLISHED",
          eventDate: "2026-12-01T00:00:00.000Z",
          registrationDeadline: "2026-11-20T00:00:00.000Z",
          maxQuota: 25,
          currentRegistered: 24,
        },
        NOW,
      ),
    ).toBe("OPEN");
  });

  it("mengembalikan OPEN saat kuota tidak dibatasi", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "PUBLISHED",
          eventDate: "2026-12-01T00:00:00.000Z",
          maxQuota: null,
          currentRegistered: 1000,
        },
        NOW,
      ),
    ).toBe("OPEN");
  });

  it("mengembalikan OPEN saat tanggal tidak diisi", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "PUBLISHED",
          currentRegistered: 0,
        },
        NOW,
      ),
    ).toBe("OPEN");
  });

  it("menerima tanggal dalam bentuk string dan Date", () => {
    expect(
      deriveDisplayStatus(
        {
          status: "PUBLISHED",
          eventDate: new Date("2026-11-01T00:00:00.000Z"),
          currentRegistered: 0,
        },
        NOW,
      ),
    ).toBe("ENDED");
  });
});

describe("tabCondition", () => {
  const openEvent = {
    status: "PUBLISHED" as const,
    eventDate: "2026-12-01T00:00:00.000Z",
    registrationDeadline: "2026-11-20T00:00:00.000Z",
    maxQuota: 10,
    currentRegistered: 3,
  };

  it("menempatkan acara OPEN di tab open", () => {
    expect(tabCondition(openEvent, "open", NOW)).toBe(true);
    expect(tabCondition(openEvent, "closed", NOW)).toBe(false);
    expect(tabCondition(openEvent, "draft", NOW)).toBe(false);
  });

  it("menempatkan acara QUOTA_FULL juga di tab open", () => {
    expect(
      tabCondition({ ...openEvent, currentRegistered: 10 }, "open", NOW),
    ).toBe(true);
  });

  it("menempatkan acara REGISTRATION_CLOSED di tab closed", () => {
    expect(
      tabCondition(
        {
          ...openEvent,
          registrationDeadline: "2026-11-01T00:00:00.000Z",
        },
        "closed",
        NOW,
      ),
    ).toBe(true);
  });

  it("menempatkan acara ENDED di tab ended", () => {
    expect(
      tabCondition(
        {
          ...openEvent,
          eventDate: "2026-11-01T00:00:00.000Z",
        },
        "ended",
        NOW,
      ),
    ).toBe(true);
  });

  it("menempatkan draf di tab draft", () => {
    expect(tabCondition({ ...openEvent, status: "DRAFT" }, "draft", NOW)).toBe(
      true,
    );
  });

  it("menempatkan acara batal di tab cancelled", () => {
    expect(
      tabCondition({ ...openEvent, status: "CANCELLED" }, "cancelled", NOW),
    ).toBe(true);
  });

  it("memakai daftar tab yang sama dengan kontrak", () => {
    expect(ORGANIZER_EVENT_TABS).toEqual([
      "draft",
      "open",
      "closed",
      "ended",
      "cancelled",
    ]);
  });
});

describe("deriveVerificationState", () => {
  it("mengembalikan NOT_SUBMITTED saat status kosong", () => {
    expect(deriveVerificationState()).toBe("NOT_SUBMITTED");
    expect(deriveVerificationState(null)).toBe("NOT_SUBMITTED");
    expect(deriveVerificationState("PENDING", false)).toBe("NOT_SUBMITTED");
  });

  it.each(["PENDING", "APPROVED", "REJECTED", "NEED_MORE_DOCS"] as const)(
    "meneruskan status %s",
    (status) => {
      expect(deriveVerificationState(status)).toBe(status);
    },
  );
});
