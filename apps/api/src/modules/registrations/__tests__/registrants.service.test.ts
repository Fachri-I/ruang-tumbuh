import {
  RegistrantListQuerySchema,
  RejectRegistrantRequestSchema,
} from "@ruang-tumbuh/shared";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { EmailProducer } from "../../../common/email/email-producer.service.js";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import type { StorageService } from "../../uploads/storage.service.js";
import type {
  RegistrantEventRecord,
  RegistrantRecord,
  StudentRegistrationCounts,
} from "../registrations.repository.js";
import { RegistrationsService } from "../registrations.service.js";

const ACCOUNT: AuthenticatedAccount = {
  id: "33333333-3333-4333-8333-333333333333",
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "himti@walisongo.ac.id",
  displayName: "HIMTI UIN Walisongo",
  emailVerified: true,
  verificationStatus: "APPROVED",
  hasSubmission: true,
  passwordChangedAt: null,
};

const DAY = 24 * 60 * 60 * 1000;

const EVENT_ID = "22222222-2222-4222-8222-222222222222";

const REGISTRANT: RegistrantRecord = {
  id: "3f2a91bc-04d7-4a11-8f01-123456789abc",
  studentId: "11111111-1111-4111-8111-111111111111",
  status: "PENDING",
  registrationDate: new Date("2026-10-25T08:10:00.000Z"),
  cancelledAt: null,
  decidedAt: null,
  decisionNote: null,
  dynamicFormResponses: { alasan: "Ingin belajar." },
  student: {
    fullName: "Nabila Rahma",
    email: "nabila.r@gmail.com",
    nim: "2206012345",
  },
};

const EVENT: RegistrantEventRecord = {
  id: EVENT_ID,
  title: "Seminar Karier",
  requiresSelection: true,
  maxQuota: 10,
  currentRegistered: 2,
  eventDate: new Date(Date.now() + 10 * DAY),
  registrationDeadline: new Date(Date.now() + 8 * DAY),
  status: "PUBLISHED",
  dynamicFormSchema: [],
};

const COUNTS: StudentRegistrationCounts = {
  all: 4,
  PENDING: 2,
  REGISTERED: 1,
  REJECTED: 1,
  CANCELLED: 0,
};

function createHarness() {
  const registrations = {
    listRegistrants: vi.fn(async () => ({
      records: [REGISTRANT],
      counts: COUNTS,
      event: EVENT,
    })),
    accept: vi.fn(async () => ({
      registrant: { ...REGISTRANT, status: "REGISTERED" as const },
      email: {
        template: "registration-accepted" as const,
        occurredAt: 1_769_000_200,
      },
    })),
    reject: vi.fn(async () => ({
      registrant: {
        ...REGISTRANT,
        status: "REJECTED" as const,
        decidedAt: new Date("2026-10-26T02:00:00.000Z"),
        decisionNote: "Kuota terbatas.",
      },
      email: {
        template: "registration-rejected" as const,
        occurredAt: 1_769_000_300,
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

  return { service, registrations, email };
}

describe("RegistrationsService A-31 sampai A-33", () => {
  it("A-31 memakai paginasi, filter status, dan meta counts/event", async () => {
    const { service, registrations } = createHarness();

    const result = await service.listRegistrants(
      ACCOUNT,
      EVENT_ID,
      RegistrantListQuerySchema.parse({
        status: "PENDING",
        page: "2",
        pageSize: "10",
      }),
    );

    expect(registrations.listRegistrants).toHaveBeenCalledWith(
      ACCOUNT.id,
      EVENT_ID,
      "PENDING",
      10,
      10,
    );
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).not.toHaveProperty("studentId");
    expect(result.meta).toMatchObject({
      page: 2,
      pageSize: 10,
      totalItems: COUNTS.PENDING,
      totalPages: 1,
      counts: COUNTS,
      event: {
        id: EVENT_ID,
        title: "Seminar Karier",
        displayStatus: "OPEN",
      },
    });
  });

  it("A-31 tanpa filter memakai total seluruh pendaftar", async () => {
    const { service } = createHarness();

    const result = await service.listRegistrants(
      ACCOUNT,
      EVENT_ID,
      RegistrantListQuerySchema.parse({}),
    );

    expect(result.meta).toMatchObject({
      page: 1,
      pageSize: 20,
      totalItems: COUNTS.all,
      totalPages: 1,
    });
  });

  it("A-32 menerima pendaftar lalu mengantrekan email ke mahasiswa", async () => {
    const { service, email } = createHarness();

    const result = await service.accept(ACCOUNT, EVENT_ID, REGISTRANT.id);

    expect(email.enqueueRegistration).toHaveBeenCalledWith(
      "registration-accepted",
      REGISTRANT.studentId,
      REGISTRANT.id,
      1_769_000_200,
    );
    expect(result).toMatchObject({
      id: REGISTRANT.id,
      status: "REGISTERED",
      student: { fullName: "Nabila Rahma" },
    });
  });

  it("A-33 menolak dengan catatan lalu mengantrekan email", async () => {
    const { service, registrations, email } = createHarness();

    const result = await service.reject(
      ACCOUNT,
      EVENT_ID,
      REGISTRANT.id,
      RejectRegistrantRequestSchema.parse({ note: "  Kuota terbatas.  " }),
    );

    expect(registrations.reject).toHaveBeenCalledWith(
      ACCOUNT.id,
      EVENT_ID,
      REGISTRANT.id,
      "Kuota terbatas.",
      expect.any(Date),
    );
    expect(email.enqueueRegistration).toHaveBeenCalledWith(
      "registration-rejected",
      REGISTRANT.studentId,
      REGISTRANT.id,
      1_769_000_300,
    );
    expect(result).toMatchObject({
      status: "REJECTED",
      decisionNote: "Kuota terbatas.",
    });
  });

  it("A-33 tanpa catatan mengirim null", async () => {
    const { service, registrations } = createHarness();

    await service.reject(
      ACCOUNT,
      EVENT_ID,
      REGISTRANT.id,
      RejectRegistrantRequestSchema.parse({}),
    );

    expect(registrations.reject).toHaveBeenCalledWith(
      ACCOUNT.id,
      EVENT_ID,
      REGISTRANT.id,
      null,
      expect.any(Date),
    );
  });

  it("A-32/A-33 tidak mengantrekan email bila transaksi gagal", async () => {
    const { service, registrations, email } = createHarness();
    registrations.accept.mockRejectedValueOnce(
      Object.assign(new Error("penuh"), {
        code: "QUOTA_FULL",
        httpStatus: 409,
      }),
    );
    registrations.reject.mockRejectedValueOnce(
      Object.assign(new Error("bukan pending"), {
        code: "REGISTRATION_NOT_PENDING",
        httpStatus: 409,
      }),
    );

    await expect(
      service.accept(ACCOUNT, EVENT_ID, REGISTRANT.id),
    ).rejects.toMatchObject({ code: "QUOTA_FULL" });
    await expect(
      service.reject(
        ACCOUNT,
        EVENT_ID,
        REGISTRANT.id,
        RejectRegistrantRequestSchema.parse({}),
      ),
    ).rejects.toMatchObject({ code: "REGISTRATION_NOT_PENDING" });

    expect(email.enqueueRegistration).not.toHaveBeenCalled();
  });
});
