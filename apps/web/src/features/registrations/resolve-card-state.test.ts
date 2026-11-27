import { describe, expect, it } from "vitest";
import type { Account, RegistrationStatus } from "@ruang-tumbuh/shared";
import type { EventDetail, StudentRegistration } from "@/lib/types/contracts";
import { resolveCardState } from "./resolve-card-state";

const STUDENT: Account = {
  id: "11111111-1111-4111-8111-111111111111",
  accountType: "STUDENT",
  role: "STUDENT",
  email: "nabila.r@gmail.com",
  displayName: "Nabila Rahma",
  emailVerified: true,
  verificationState: null,
  homePath: "/student/registrations",
};

const ORGANIZER: Account = {
  id: "44444444-4444-4444-8444-444444444444",
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "bem.fst@uin-walisongo.ac.id",
  displayName: "BEM Fakultas Sains dan Teknologi",
  emailVerified: true,
  verificationState: "APPROVED",
  homePath: "/organizer",
};

const EVENT: EventDetail = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  title: "Seminar Karier",
  category: "SEMINAR",
  posterUrl: null,
  location: "Aula Kampus 3",
  eventDate: "2026-12-12T02:00:00.000Z",
  registrationDeadline: "2026-12-01T16:59:59.000Z",
  maxQuota: 100,
  currentRegistered: 72,
  requiresSelection: false,
  status: "PUBLISHED",
  displayStatus: "OPEN",
  organizer: { id: "22222222-2222-4222-8222-222222222222", name: "BEM" },
  description: "Deskripsi",
  dynamicFormSchema: [],
  publishedAt: "2026-10-20T04:00:00.000Z",
  cancellationReason: null,
};

function registration(
  status: RegistrationStatus,
  overrides: Partial<StudentRegistration> = {},
): StudentRegistration {
  return {
    id: "99999999-9999-4999-8999-999999999999",
    status,
    registrationDate: "2026-10-28T03:00:00.000Z",
    cancelledAt: null,
    decidedAt: null,
    decisionNote: null,
    dynamicFormResponses: {},
    event: {
      id: EVENT.id,
      title: EVENT.title,
      category: EVENT.category,
      posterUrl: EVENT.posterUrl,
      location: EVENT.location,
      eventDate: EVENT.eventDate,
      registrationDeadline: EVENT.registrationDeadline,
      maxQuota: EVENT.maxQuota,
      currentRegistered: EVENT.currentRegistered,
      requiresSelection: EVENT.requiresSelection,
      status: EVENT.status,
      displayStatus: EVENT.displayStatus,
      organizer: EVENT.organizer,
    },
    ...overrides,
  };
}

describe("resolveCardState", () => {
  it("acara dibatalkan menang atas semua state dan membawa alasan", () => {
    expect(
      resolveCardState(
        {
          ...EVENT,
          status: "CANCELLED",
          displayStatus: "CANCELLED",
          cancellationReason: "Kendala operasional.",
        },
        STUDENT,
        registration("REGISTERED"),
      ),
    ).toEqual({
      kind: "event_cancelled",
      reason: "Kendala operasional.",
    });

    expect(
      resolveCardState(
        { ...EVENT, status: "CANCELLED", displayStatus: "CANCELLED" },
        null,
        null,
      ),
    ).toEqual({ kind: "event_cancelled", reason: null });
  });

  it("penyelenggara melihat info khusus, termasuk saat punya pendaftaran", () => {
    expect(resolveCardState(EVENT, ORGANIZER, null)).toEqual({
      kind: "viewed_by_organizer",
    });
    expect(resolveCardState(EVENT, ORGANIZER, registration("PENDING"))).toEqual(
      { kind: "viewed_by_organizer" },
    );
  });

  it("pendaftaran PENDING menjadi menunggu seleksi", () => {
    const row = registration("PENDING");

    expect(resolveCardState(EVENT, STUDENT, row)).toEqual({
      kind: "pending",
      registration: row,
    });
  });

  it.each(["REGISTERED", "ATTENDED"] as const)(
    "pendaftaran %s menjadi sudah terdaftar",
    (status) => {
      const row = registration(status);

      expect(resolveCardState(EVENT, STUDENT, row)).toEqual({
        kind: "registered",
        registration: row,
      });
    },
  );

  it("pendaftaran REJECTED menampilkan catatan dan tanpa tombol", () => {
    expect(
      resolveCardState(
        EVENT,
        STUDENT,
        registration("REJECTED", { decisionNote: "Kuota divisi penuh." }),
      ),
    ).toEqual({ kind: "rejected", note: "Kuota divisi penuh." });

    expect(resolveCardState(EVENT, STUDENT, registration("REJECTED"))).toEqual({
      kind: "rejected",
      note: null,
    });
  });

  it("pendaftaran CANCELLED membuka peluang daftar lagi", () => {
    expect(resolveCardState(EVENT, STUDENT, registration("CANCELLED"))).toEqual(
      {
        kind: "can_register",
        mode: "one_click",
        hasForm: false,
        reregister: true,
      },
    );
  });

  it("pendaftaran ditutup dibedakan dari acara selesai", () => {
    expect(
      resolveCardState(
        { ...EVENT, displayStatus: "REGISTRATION_CLOSED" },
        STUDENT,
        null,
      ),
    ).toEqual({ kind: "registration_closed", ended: false });

    expect(
      resolveCardState({ ...EVENT, displayStatus: "ENDED" }, STUDENT, null),
    ).toEqual({ kind: "registration_closed", ended: true });
  });

  it("kuota penuh muncul sebelum pemeriksaan sesi", () => {
    expect(
      resolveCardState({ ...EVENT, displayStatus: "QUOTA_FULL" }, null, null),
    ).toEqual({ kind: "quota_full" });
  });

  it("tamu diarahkan masuk", () => {
    expect(resolveCardState(EVENT, null, null)).toEqual({
      kind: "login_required",
    });
  });

  it("email belum terverifikasi menahan pendaftaran", () => {
    expect(
      resolveCardState(EVENT, { ...STUDENT, emailVerified: false }, null),
    ).toEqual({ kind: "email_unverified" });
  });

  it("varian can_register: satu klik, form tambahan, seleksi, daftar lagi", () => {
    expect(resolveCardState(EVENT, STUDENT, null)).toEqual({
      kind: "can_register",
      mode: "one_click",
      hasForm: false,
      reregister: false,
    });

    expect(
      resolveCardState(
        {
          ...EVENT,
          dynamicFormSchema: [
            {
              field: "motivasi",
              label: "Alasan mengikuti",
              type: "textarea",
              required: true,
              options: null,
            },
          ],
        },
        STUDENT,
        null,
      ),
    ).toEqual({
      kind: "can_register",
      mode: "one_click",
      hasForm: true,
      reregister: false,
    });

    expect(
      resolveCardState({ ...EVENT, requiresSelection: true }, STUDENT, null),
    ).toEqual({
      kind: "can_register",
      mode: "selection",
      hasForm: false,
      reregister: false,
    });

    expect(
      resolveCardState(
        { ...EVENT, requiresSelection: true },
        STUDENT,
        registration("CANCELLED"),
      ),
    ).toEqual({
      kind: "can_register",
      mode: "selection",
      hasForm: false,
      reregister: true,
    });
  });
});
