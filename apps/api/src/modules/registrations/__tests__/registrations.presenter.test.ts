import { describe, expect, it } from "vitest";
import {
  ticketAvailable,
  ticketCode,
} from "../registrations.rules.js";
import {
  toStudentRegistrationDetailDto,
  toStudentRegistrationDto,
  totalForFilter,
} from "../registrations.presenter.js";
import type { StudentRegistrationRecord } from "../registrations.repository.js";

const DAY = 24 * 60 * 60 * 1000;

const RECORD: StudentRegistrationRecord = {
  id: "3f2a91bc-04d7-4a11-8f01-123456789abc",
  status: "REGISTERED",
  registrationDate: new Date("2026-10-27T05:12:00.000Z"),
  cancelledAt: null,
  decidedAt: null,
  decisionNote: null,
  dynamicFormResponses: { motivasi: "Ingin belajar." },
  event: {
    id: "22222222-2222-4222-8222-222222222222",
    organizerId: "33333333-3333-4333-8333-333333333333",
    organizerName: "HIMTI UIN Walisongo",
    title: "Seminar Karier",
    category: "SEMINAR",
    posterKey: "posters/org/poster.jpg",
    location: "Aula Kampus 3",
    eventDate: new Date(Date.now() + 10 * DAY),
    registrationDeadline: new Date(Date.now() + 8 * DAY),
    maxQuota: 100,
    currentRegistered: 1,
    requiresSelection: false,
    status: "PUBLISHED",
    publishedAt: new Date("2026-10-20T02:20:00.000Z"),
    cancellationReason: null,
  },
};

const storage = {
  publicUrl: (key: string) => `https://cdn.example/${key}`,
};

describe("registrations presenter", () => {
  it("menyusun StudentRegistration tanpa data internal", () => {
    const dto = toStudentRegistrationDto(RECORD, storage);

    expect(dto).toMatchObject({
      id: RECORD.id,
      status: "REGISTERED",
      registrationDate: "2026-10-27T05:12:00.000Z",
      cancelledAt: null,
      decidedAt: null,
      decisionNote: null,
      dynamicFormResponses: { motivasi: "Ingin belajar." },
      event: {
        id: RECORD.event.id,
        title: "Seminar Karier",
        posterUrl: "https://cdn.example/posters/org/poster.jpg",
        displayStatus: "OPEN",
        organizer: { id: RECORD.event.organizerId, name: "HIMTI UIN Walisongo" },
      },
    });
    expect(dto).not.toHaveProperty("studentId");
    expect(dto.event).not.toHaveProperty("cancellationReason");
  });

  it("menyertakan cancellationReason hanya saat acara CANCELLED", () => {
    const dto = toStudentRegistrationDto(
      {
        ...RECORD,
        event: {
          ...RECORD.event,
          status: "CANCELLED",
          cancellationReason: "Pembicara berhalangan.",
        },
      },
      storage,
    );

    expect(dto.event).toMatchObject({
      status: "CANCELLED",
      cancellationReason: "Pembicara berhalangan.",
    });
  });

  it("A-17 menurunkan kode tiket dan status ketersediaan", () => {
    const detail = toStudentRegistrationDetailDto(
      RECORD,
      { fullName: "Nabila Rahma", nim: "2206012345" },
      storage,
    );

    expect(detail.ticket).toEqual({
      code: "RT-3F2A91BC04D7",
      available: true,
    });
    expect(detail.student).toEqual({
      fullName: "Nabila Rahma",
      nim: "2206012345",
    });
  });

  it("A-17 menyembunyikan kode tiket saat tidak berlaku", () => {
    const pending = toStudentRegistrationDetailDto(
      { ...RECORD, status: "PENDING" },
      { fullName: "Nabila Rahma", nim: null },
      storage,
    );
    const cancelledEvent = toStudentRegistrationDetailDto(
      {
        ...RECORD,
        event: { ...RECORD.event, status: "CANCELLED" },
      },
      { fullName: "Nabila Rahma", nim: null },
      storage,
    );

    expect(pending.ticket).toEqual({ code: null, available: false });
    expect(cancelledEvent.ticket).toEqual({ code: null, available: false });
  });

  it("menghitung total sesuai filter, REGISTERED termasuk ATTENDED", () => {
    const counts = {
      all: 5,
      PENDING: 1,
      REGISTERED: 3,
      REJECTED: 0,
      CANCELLED: 1,
    };

    expect(totalForFilter(counts, undefined)).toBe(5);
    expect(totalForFilter(counts, "REGISTERED")).toBe(3);
    expect(totalForFilter(counts, "CANCELLED")).toBe(1);
  });

  it("kode tiket selalu RT- + 12 heksadesimal huruf besar", () => {
    expect(ticketCode("abcdef01-2345-6789-abcd-ef0123456789")).toBe(
      "RT-ABCDEF012345",
    );
    expect(ticketAvailable("ATTENDED", "PUBLISHED")).toBe(true);
    expect(ticketAvailable("ATTENDED", "CANCELLED")).toBe(false);
  });
});
