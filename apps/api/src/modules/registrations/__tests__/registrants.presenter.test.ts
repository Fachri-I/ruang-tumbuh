import { describe, expect, it } from "vitest";
import {
  toRegistrantDto,
  toRegistrantEventDto,
} from "../registrations.presenter.js";
import type {
  RegistrantEventRecord,
  RegistrantRecord,
} from "../registrations.repository.js";

const DAY = 24 * 60 * 60 * 1000;

const RECORD: RegistrantRecord = {
  id: "3f2a91bc-04d7-4a11-8f01-123456789abc",
  studentId: "11111111-1111-4111-8111-111111111111",
  status: "PENDING",
  registrationDate: new Date("2026-10-25T08:10:00.000Z"),
  cancelledAt: null,
  decidedAt: null,
  decisionNote: null,
  dynamicFormResponses: { alasan: "Ingin belajar mengelola acara kampus." },
  student: {
    fullName: "Nabila Rahma",
    email: "nabila.r@gmail.com",
    nim: "2206012345",
  },
};

const EVENT: RegistrantEventRecord = {
  id: "22222222-2222-4222-8222-222222222222",
  title: "Seminar Karier",
  requiresSelection: true,
  maxQuota: 100,
  currentRegistered: 3,
  eventDate: new Date(Date.now() + 10 * DAY),
  registrationDeadline: new Date(Date.now() + 8 * DAY),
  status: "PUBLISHED",
  dynamicFormSchema: [
    {
      field: "alasan",
      label: "Alasan",
      type: "textarea",
      required: true,
      options: null,
    },
  ],
};

describe("registrants presenter", () => {
  it("menyusun Registrant sesuai kontrak tanpa studentId", () => {
    const dto = toRegistrantDto(RECORD);

    expect(dto).toEqual({
      id: RECORD.id,
      status: "PENDING",
      registrationDate: "2026-10-25T08:10:00.000Z",
      cancelledAt: null,
      decidedAt: null,
      decisionNote: null,
      dynamicFormResponses: {
        alasan: "Ingin belajar mengelola acara kampus.",
      },
      student: {
        fullName: "Nabila Rahma",
        email: "nabila.r@gmail.com",
        nim: "2206012345",
      },
    });
    expect(dto).not.toHaveProperty("studentId");
  });

  it("menyertakan decidedAt dan decisionNote saat sudah diputuskan", () => {
    const dto = toRegistrantDto({
      ...RECORD,
      status: "REJECTED",
      decidedAt: new Date("2026-10-26T02:00:00.000Z"),
      decisionNote: "Kuota prioritas untuk angkatan 2023.",
    });

    expect(dto).toMatchObject({
      status: "REJECTED",
      decidedAt: "2026-10-26T02:00:00.000Z",
      decisionNote: "Kuota prioritas untuk angkatan 2023.",
    });
  });

  it("menyusun meta.event dengan displayStatus dan skema form", () => {
    const dto = toRegistrantEventDto(EVENT);

    expect(dto).toMatchObject({
      id: EVENT.id,
      title: "Seminar Karier",
      requiresSelection: true,
      maxQuota: 100,
      currentRegistered: 3,
      status: "PUBLISHED",
      displayStatus: "OPEN",
      dynamicFormSchema: EVENT.dynamicFormSchema,
    });
  });

  it("menurunkan displayStatus CANCELLED dan ENDED", () => {
    expect(
      toRegistrantEventDto({ ...EVENT, status: "CANCELLED" }).displayStatus,
    ).toBe("CANCELLED");
    expect(
      toRegistrantEventDto({
        ...EVENT,
        eventDate: new Date(Date.now() - DAY),
      }).displayStatus,
    ).toBe("ENDED");
  });
});
