import {
  CreateRegistrationRequestSchema,
  StudentRegistrationListQuerySchema,
} from "@ruang-tumbuh/shared";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { EmailProducer } from "../../../common/email/email-producer.service.js";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import type { StorageService } from "../../uploads/storage.service.js";
import type {
  StudentRegistrationCounts,
  StudentRegistrationRecord,
} from "../registrations.repository.js";
import { RegistrationsService } from "../registrations.service.js";

const ACCOUNT: AuthenticatedAccount = {
  id: "11111111-1111-4111-8111-111111111111",
  accountType: "STUDENT",
  role: "STUDENT",
  email: "nabila@student.walisongo.ac.id",
  displayName: "Nabila Rahma",
  emailVerified: true,
  verificationStatus: null,
  hasSubmission: false,
  passwordChangedAt: null,
};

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
    posterKey: null,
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

const COUNTS: StudentRegistrationCounts = {
  all: 4,
  PENDING: 1,
  REGISTERED: 2,
  REJECTED: 1,
  CANCELLED: 1,
};

function createHarness() {
  const registrations = {
    register: vi.fn(async () => ({
      registration: RECORD,
      email: {
        template: "registration-confirmed" as const,
        occurredAt: 1_769_000_000,
      },
    })),
    list: vi.fn(async () => ({ records: [RECORD], counts: COUNTS })),
    findForStudent: vi.fn(
      async () => RECORD as StudentRegistrationRecord | null,
    ),
    findStudentProfile: vi.fn(async () => ({
      fullName: "Nabila Rahma",
      nim: "2206012345",
    })),
    cancel: vi.fn(async () => ({
      registration: { ...RECORD, status: "CANCELLED" as const },
      email: {
        template: "registration-cancelled" as const,
        occurredAt: 1_769_000_100,
      },
    })),
  };
  const storage = { publicUrl: () => null };
  const rateLimit = { assertWithin: vi.fn(async () => undefined) };
  const email = { enqueueRegistration: vi.fn(async () => true) };

  const service = new RegistrationsService(
    registrations as unknown as ConstructorParameters<
      typeof RegistrationsService
    >[0],
    storage as unknown as StorageService,
    rateLimit as unknown as RateLimitService,
    email as unknown as EmailProducer,
  );

  return { service, registrations, rateLimit, email };
}

describe("RegistrationsService", () => {
  it("A-15 membatasi 10 permintaan per menit per akun lalu mengantrekan email", async () => {
    const { service, rateLimit, email } = createHarness();

    const result = await service.register(
      ACCOUNT,
      RECORD.event.id,
      CreateRegistrationRequestSchema.parse({}),
    );

    expect(rateLimit.assertWithin).toHaveBeenCalledWith(
      `registrations:create:${ACCOUNT.id}`,
      10,
      60,
    );
    expect(email.enqueueRegistration).toHaveBeenCalledWith(
      "registration-confirmed",
      ACCOUNT.id,
      RECORD.id,
      1_769_000_000,
    );
    expect(result).toMatchObject({
      id: RECORD.id,
      status: "REGISTERED",
      registrationDate: "2026-10-27T05:12:00.000Z",
      event: { title: "Seminar Karier" },
    });
  });

  it("A-15 tidak mengantrekan email bila transaksi gagal", async () => {
    const { service, registrations, email } = createHarness();
    registrations.register.mockRejectedValueOnce(
      Object.assign(new Error("penuh"), {
        code: "QUOTA_FULL",
        httpStatus: 409,
      }),
    );

    await expect(
      service.register(
        ACCOUNT,
        RECORD.event.id,
        CreateRegistrationRequestSchema.parse({}),
      ),
    ).rejects.toMatchObject({ code: "QUOTA_FULL" });

    expect(email.enqueueRegistration).not.toHaveBeenCalled();
  });

  it("A-16 memakai paginasi, filter, dan total sesuai filter", async () => {
    const { service, registrations } = createHarness();

    const result = await service.list(
      ACCOUNT,
      StudentRegistrationListQuerySchema.parse({
        status: "REGISTERED",
        eventId: RECORD.event.id,
        page: "2",
        pageSize: "10",
      }),
    );

    expect(registrations.list).toHaveBeenCalledWith(
      ACCOUNT.id,
      "REGISTERED",
      RECORD.event.id,
      10,
      10,
    );
    expect(result.meta).toMatchObject({
      page: 2,
      pageSize: 10,
      totalItems: COUNTS.REGISTERED,
      totalPages: 1,
      counts: COUNTS,
    });
  });

  it("A-17 menjawab 404 bila pendaftaran bukan milik pemanggil", async () => {
    const { service, registrations } = createHarness();
    registrations.findForStudent.mockResolvedValueOnce(null);

    await expect(
      service.get(ACCOUNT, RECORD.id),
    ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });
  });

  it("A-17 menyertakan data mahasiswa dan tiket yang berlaku", async () => {
    const { service } = createHarness();

    const result = await service.get(ACCOUNT, RECORD.id);

    expect(result.student).toEqual({
      fullName: "Nabila Rahma",
      nim: "2206012345",
    });
    expect(result.ticket).toEqual({
      code: "RT-3F2A91BC04D7",
      available: true,
    });
  });

  it("A-18 membatalkan lalu mengantrekan email konfirmasi", async () => {
    const { service, email } = createHarness();

    const result = await service.cancel(ACCOUNT, RECORD.id);

    expect(email.enqueueRegistration).toHaveBeenCalledWith(
      "registration-cancelled",
      ACCOUNT.id,
      RECORD.id,
      1_769_000_100,
    );
    expect(result.status).toBe("CANCELLED");
  });
});
