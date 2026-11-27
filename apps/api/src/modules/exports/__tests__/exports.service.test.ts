import { Logger } from "@nestjs/common";
import { ExportRegistrantsQuerySchema } from "@ruang-tumbuh/shared";
import type { Readable } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import type {
  RegistrantEventRecord,
  RegistrantRecord,
  RegistrationsRepository,
} from "../../registrations/registrations.repository.js";
import { ExportsService } from "../exports.service.js";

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

const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const DAY = 24 * 60 * 60 * 1000;

const EVENT: RegistrantEventRecord = {
  id: EVENT_ID,
  title: "Seminar Karier",
  requiresSelection: true,
  maxQuota: 10,
  currentRegistered: 1,
  eventDate: new Date(Date.now() + 10 * DAY),
  registrationDeadline: new Date(Date.now() + 8 * DAY),
  status: "PUBLISHED",
  dynamicFormSchema: [],
};

const REGISTRANT: RegistrantRecord = {
  id: "3f2a91bc-04d7-4a11-8f01-123456789abc",
  studentId: "11111111-1111-4111-8111-111111111111",
  status: "PENDING",
  registrationDate: new Date("2026-10-25T18:10:00.000Z"),
  cancelledAt: null,
  decidedAt: null,
  decisionNote: null,
  dynamicFormResponses: {},
  student: {
    fullName: "Nabila Rahma",
    email: "nabila.r@gmail.com",
    nim: "2206012345",
  },
};

async function readStream(stream: Readable): Promise<string> {
  const chunks: Buffer[] = [];

  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string));
  }

  return Buffer.concat(chunks).toString("utf8");
}

function createHarness() {
  const registrations = {
    listForExport: vi.fn(async () => ({
      event: EVENT,
      records: [REGISTRANT],
    })),
  };
  const rateLimit = { assertWithin: vi.fn(async () => undefined) };

  const service = new ExportsService(
    registrations as unknown as RegistrationsRepository,
    rateLimit as unknown as RateLimitService,
  );

  return { service, registrations, rateLimit };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ExportsService A-34", () => {
  it("membatasi 5 ekspor per menit per akun", async () => {
    const { service, rateLimit } = createHarness();

    await service.exportRegistrants(
      ACCOUNT,
      EVENT_ID,
      ExportRegistrantsQuerySchema.parse({ format: "csv" }),
    );

    expect(rateLimit.assertWithin).toHaveBeenCalledWith(
      `registrations:export:${ACCOUNT.id}`,
      5,
      60,
    );
  });

  it("meneruskan filter status ke repository", async () => {
    const { service, registrations } = createHarness();

    await service.exportRegistrants(
      ACCOUNT,
      EVENT_ID,
      ExportRegistrantsQuerySchema.parse({
        format: "xlsx",
        status: "REJECTED",
      }),
    );

    expect(registrations.listForExport).toHaveBeenCalledWith(
      ACCOUNT.id,
      EVENT_ID,
      "REJECTED",
    );
  });

  it("CSV memakai content type dan nama berkas kontrak", async () => {
    const { service } = createHarness();

    const file = await service.exportRegistrants(
      ACCOUNT,
      EVENT_ID,
      ExportRegistrantsQuerySchema.parse({ format: "csv" }),
    );

    expect(file.contentType).toBe("text/csv; charset=utf-8");
    expect(file.filename).toMatch(/^pendaftar-seminar-karier-\d{8}\.csv$/);
    expect(await readStream(file.stream)).toContain(
      "1,Nabila Rahma,nabila.r@gmail.com,2206012345,Menunggu",
    );
  });

  it("XLSX memakai content type spreadsheet", async () => {
    const { service } = createHarness();

    const file = await service.exportRegistrants(
      ACCOUNT,
      EVENT_ID,
      ExportRegistrantsQuerySchema.parse({ format: "xlsx" }),
    );

    expect(file.contentType).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(file.filename).toMatch(/^pendaftar-seminar-karier-\d{8}\.xlsx$/);
  });

  it("mencatat log keamanan registrants_export", async () => {
    const log = vi
      .spyOn(Logger.prototype, "log")
      .mockImplementation(() => undefined);
    const { service } = createHarness();

    await service.exportRegistrants(
      ACCOUNT,
      EVENT_ID,
      ExportRegistrantsQuerySchema.parse({ format: "csv" }),
    );

    expect(log).toHaveBeenCalledWith(
      `[registrants_export] accountId=${ACCOUNT.id} eventId=${EVENT_ID} format=csv rows=1`,
    );
  });

  it("meneruskan 404 acara bukan milik penyelenggara", async () => {
    const log = vi
      .spyOn(Logger.prototype, "log")
      .mockImplementation(() => undefined);
    const { service, registrations } = createHarness();
    registrations.listForExport.mockRejectedValueOnce(
      Object.assign(new Error("Tidak ditemukan"), { code: "NOT_FOUND" }),
    );

    await expect(
      service.exportRegistrants(
        ACCOUNT,
        EVENT_ID,
        ExportRegistrantsQuerySchema.parse({ format: "csv" }),
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(log).not.toHaveBeenCalled();
  });
});
