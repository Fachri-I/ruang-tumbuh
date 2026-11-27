import { describe, expect, it } from "vitest";
import {
  EVENT_STATUS_LABELS,
  REGISTRATION_STATUS_LABELS,
  STATUS_TONE,
  VERIFICATION_STATUS_LABELS,
  registrationLabel,
} from "./status-labels";

describe("label status (DESIGN_PLAN 3.8.1)", () => {
  it("memakai label acara sesuai kontrak", () => {
    expect(EVENT_STATUS_LABELS).toEqual({
      DRAFT: "Draf",
      OPEN: "Dibuka",
      QUOTA_FULL: "Kuota Penuh",
      REGISTRATION_CLOSED: "Pendaftaran Ditutup",
      ENDED: "Selesai",
      CANCELLED: "Dibatalkan",
    });
  });

  it("memakai label pendaftaran dan verifikasi sesuai kontrak", () => {
    expect(REGISTRATION_STATUS_LABELS.PENDING).toBe("Menunggu seleksi");
    expect(REGISTRATION_STATUS_LABELS.REJECTED).toBe("Ditolak");
    expect(REGISTRATION_STATUS_LABELS.CANCELLED).toBe("Dibatalkan");
    expect(VERIFICATION_STATUS_LABELS.NOT_SUBMITTED).toBe(
      "Belum mengunggah dokumen",
    );
    expect(VERIFICATION_STATUS_LABELS.NEED_MORE_DOCS).toBe(
      "Perlu dokumen tambahan",
    );
    expect(VERIFICATION_STATUS_LABELS.APPROVED).toBe("Terverifikasi");
  });

  it("membedakan Terdaftar dan Diterima dari requiresSelection", () => {
    expect(registrationLabel(false)).toBe("Terdaftar");
    expect(registrationLabel(true)).toBe("Diterima");
  });
});

describe("tone badge (FRONTEND 5.2)", () => {
  it("memetakan tone acara", () => {
    expect(STATUS_TONE.event).toEqual({
      DRAFT: "neutral",
      OPEN: "success",
      QUOTA_FULL: "warning",
      REGISTRATION_CLOSED: "warning",
      ENDED: "neutral",
      CANCELLED: "danger",
    });
  });

  it("memetakan tone pendaftaran dan verifikasi", () => {
    expect(STATUS_TONE.registration.PENDING).toBe("warning");
    expect(STATUS_TONE.registration.REGISTERED).toBe("success");
    expect(STATUS_TONE.registration.REJECTED).toBe("danger");
    expect(STATUS_TONE.verification.PENDING).toBe("warning");
    expect(STATUS_TONE.verification.NEED_MORE_DOCS).toBe("info");
    expect(STATUS_TONE.verification.APPROVED).toBe("success");
    expect(STATUS_TONE.verification.NOT_SUBMITTED).toBe("neutral");
  });
});
