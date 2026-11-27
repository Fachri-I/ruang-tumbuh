import { describe, expect, it } from "vitest";
import type {
  OrganizerEventRecord,
  PublicEventDetailRecord,
} from "../events.repository.js";
import {
  toOrganizerEventDto,
  toOrganizerEventListItemDto,
  toPublicEventDetailDto,
  toPublicEventSummaryDto,
  type PosterUrlSource,
} from "../events.presenter.js";

const CREATED_AT = new Date("2026-10-20T02:20:00.000Z");
const UPDATED_AT = new Date("2026-10-27T05:12:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const EVENT_DATE = new Date(Date.now() + 10 * DAY);
const DEADLINE = new Date(Date.now() + 8 * DAY);

const storage: PosterUrlSource = {
  publicUrl: (objectKey) => `https://cdn.example/${objectKey}`,
};

function event(
  overrides: Partial<OrganizerEventRecord> = {},
): OrganizerEventRecord {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    organizerId: "22222222-2222-4222-8222-222222222222",
    organizerName: "HMJ Ekonomi Syariah",
    title: "Seminar Karier",
    category: "SEMINAR",
    location: "Aula Kampus 3",
    description: "Deskripsi **aman**.",
    posterKey: "posters/22222222-2222-4222-8222-222222222222/poster.jpg",
    eventDate: EVENT_DATE,
    registrationDeadline: DEADLINE,
    maxQuota: 150,
    currentRegistered: 88,
    requiresSelection: false,
    dynamicFormSchema: [],
    status: "PUBLISHED",
    publishedAt: CREATED_AT,
    cancellationReason: null,
    cancelledAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    pendingCount: 3,
    hasRegistrations: true,
    ...overrides,
  };
}

describe("Public event presenter", () => {
  const detailRecord: PublicEventDetailRecord = {
    id: "11111111-1111-4111-8111-111111111111",
    organizerId: "22222222-2222-4222-8222-222222222222",
    organizerName: "HMJ Ekonomi Syariah",
    title: "Seminar Karier",
    category: "SEMINAR",
    posterKey: "posters/22222222-2222-4222-8222-222222222222/poster.jpg",
    location: "Aula Kampus 3",
    eventDate: EVENT_DATE,
    registrationDeadline: DEADLINE,
    maxQuota: 150,
    currentRegistered: 88,
    requiresSelection: false,
    status: "PUBLISHED",
    publishedAt: CREATED_AT,
    description: "Deskripsi **aman**.",
    dynamicFormSchema: [],
    cancellationReason: null,
  };

  it("EventSummary memuat kontrak katalog tanpa kolom internal", () => {
    const dto = toPublicEventSummaryDto(detailRecord, storage);

    expect(dto).toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      title: "Seminar Karier",
      category: "SEMINAR",
      posterUrl:
        "https://cdn.example/posters/22222222-2222-4222-8222-222222222222/poster.jpg",
      location: "Aula Kampus 3",
      eventDate: EVENT_DATE.toISOString(),
      registrationDeadline: DEADLINE.toISOString(),
      maxQuota: 150,
      currentRegistered: 88,
      requiresSelection: false,
      status: "PUBLISHED",
      displayStatus: "OPEN",
      organizer: {
        id: "22222222-2222-4222-8222-222222222222",
        name: "HMJ Ekonomi Syariah",
      },
    });
    expect(dto).not.toHaveProperty("organizerId");
    expect(dto).not.toHaveProperty("posterKey");
    expect(dto).not.toHaveProperty("description");
  });

  it("EventDetail menambah Markdown, skema form, dan publishedAt", () => {
    const dto = toPublicEventDetailDto(detailRecord, storage);

    expect(dto.description).toBe("Deskripsi **aman**.");
    expect(dto.dynamicFormSchema).toEqual([]);
    expect(dto.publishedAt).toBe(CREATED_AT.toISOString());
    expect(dto).not.toHaveProperty("cancellationReason");
  });

  it("alasan pembatalan hanya disertakan untuk acara CANCELLED", () => {
    const dto = toPublicEventDetailDto(
      {
        ...detailRecord,
        status: "CANCELLED",
        cancellationReason: "Pembicara berhalangan.",
      },
      storage,
    );

    expect(dto.displayStatus).toBe("CANCELLED");
    expect(dto.cancellationReason).toBe("Pembicara berhalangan.");
  });

  it("posterUrl null bila poster tidak ada atau CDN belum dikonfigurasi", () => {
    expect(
      toPublicEventSummaryDto({ ...detailRecord, posterKey: null }, storage)
        .posterUrl,
    ).toBeNull();
    expect(
      toPublicEventSummaryDto(detailRecord, { publicUrl: () => null })
        .posterUrl,
    ).toBeNull();
  });

  it("menggagalkan baris publik yang melanggar jaminan chk_complete", () => {
    expect(() =>
      toPublicEventSummaryDto({ ...detailRecord, location: null }, storage),
    ).toThrow("Data acara publik tidak lengkap: location");
    expect(() =>
      toPublicEventDetailDto({ ...detailRecord, description: null }, storage),
    ).toThrow("Data acara publik tidak lengkap: description");
    expect(() =>
      toPublicEventDetailDto({ ...detailRecord, publishedAt: null }, storage),
    ).toThrow("Data acara publik tidak lengkap: publishedAt");
  });
});

describe("OrganizerEvent presenter", () => {
  it("memetakan seluruh field kontrak tanpa kolom internal", () => {
    const dto = toOrganizerEventDto(event(), storage);

    expect(dto).toMatchObject({
      id: "11111111-1111-4111-8111-111111111111",
      title: "Seminar Karier",
      category: "SEMINAR",
      posterUrl:
        "https://cdn.example/posters/22222222-2222-4222-8222-222222222222/poster.jpg",
      posterKey: "posters/22222222-2222-4222-8222-222222222222/poster.jpg",
      location: "Aula Kampus 3",
      description: "Deskripsi **aman**.",
      dynamicFormSchema: [],
      publishedAt: CREATED_AT.toISOString(),
      eventDate: EVENT_DATE.toISOString(),
      registrationDeadline: DEADLINE.toISOString(),
      maxQuota: 150,
      currentRegistered: 88,
      pendingCount: 3,
      hasRegistrations: true,
      requiresSelection: false,
      status: "PUBLISHED",
      displayStatus: "OPEN",
      organizer: {
        id: "22222222-2222-4222-8222-222222222222",
        name: "HMJ Ekonomi Syariah",
      },
      createdAt: CREATED_AT.toISOString(),
      updatedAt: UPDATED_AT.toISOString(),
    });
    expect(dto).not.toHaveProperty("organizerId");
    expect(dto).not.toHaveProperty("deletedAt");
    expect(dto).not.toHaveProperty("cancelledAt");
    expect(dto).not.toHaveProperty("cancellationReason");
  });

  it("menurunkan displayStatus sesuai urutan 3.8.1", () => {
    const future = new Date(Date.now() + 10 * DAY);
    const deadlineFuture = new Date(Date.now() + 5 * DAY);
    const past = new Date(Date.now() - 1 * DAY);

    expect(
      toOrganizerEventDto(
        event({ eventDate: future, registrationDeadline: deadlineFuture }),
        storage,
      ).displayStatus,
    ).toBe("OPEN");
    expect(
      toOrganizerEventDto(
        event({ eventDate: future, registrationDeadline: past }),
        storage,
      ).displayStatus,
    ).toBe("REGISTRATION_CLOSED");
    expect(
      toOrganizerEventDto(
        event({ eventDate: past, registrationDeadline: past }),
        storage,
      ).displayStatus,
    ).toBe("ENDED");
    expect(
      toOrganizerEventDto(
        event({
          eventDate: future,
          registrationDeadline: deadlineFuture,
          maxQuota: 88,
          currentRegistered: 88,
        }),
        storage,
      ).displayStatus,
    ).toBe("QUOTA_FULL");
  });

  it("draf boleh memiliki field null dan tanpa poster", () => {
    const dto = toOrganizerEventDto(
      event({
        status: "DRAFT",
        category: null,
        location: null,
        description: null,
        posterKey: null,
        eventDate: null,
        registrationDeadline: null,
        maxQuota: null,
        publishedAt: null,
        currentRegistered: 0,
        pendingCount: 0,
        hasRegistrations: false,
      }),
      storage,
    );

    expect(dto.displayStatus).toBe("DRAFT");
    expect(dto.posterUrl).toBeNull();
    expect(dto.eventDate).toBeNull();
    expect(dto.publishedAt).toBeNull();
  });

  it("alasan pembatalan hanya muncul pada acara CANCELLED", () => {
    const dto = toOrganizerEventDto(
      event({
        status: "CANCELLED",
        cancellationReason: "Pembicara berhalangan.",
        cancelledAt: UPDATED_AT,
      }),
      storage,
    );

    expect(dto.displayStatus).toBe("CANCELLED");
    expect(dto.cancellationReason).toBe("Pembicara berhalangan.");
  });

  it("list item hanya memuat field kontrak A-24", () => {
    const dto = toOrganizerEventListItemDto(event(), storage);

    expect(dto).toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      title: "Seminar Karier",
      category: "SEMINAR",
      posterUrl:
        "https://cdn.example/posters/22222222-2222-4222-8222-222222222222/poster.jpg",
      requiresSelection: false,
      eventDate: EVENT_DATE.toISOString(),
      registrationDeadline: DEADLINE.toISOString(),
      maxQuota: 150,
      currentRegistered: 88,
      pendingCount: 3,
      status: "PUBLISHED",
      displayStatus: "OPEN",
      updatedAt: UPDATED_AT.toISOString(),
    });
  });
});
