// @vitest-environment jsdom
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  MOCK_REGISTRANT_ID,
  organizerEventFixture,
  registrantFixture,
  type OrganizerEventFixture,
} from "@/mocks/fixtures";
import {
  getMockOrganizerEvents,
  resetMockOrganizerEvents,
  resetMockRegistrants,
  seedMockOrganizerEvent,
  seedMockRegistrant,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { ApiError } from "@/lib/api/errors";
import { apiUrl } from "@/lib/api/client";
import {
  acceptRegistrant,
  downloadRegistrantExport,
  getRegistrants,
  readRegistrantCounts,
  readRegistrantEvent,
  rejectRegistrant,
} from "./api";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const REGISTRANT_2 = "22222222-2222-4222-8222-222222222222";
const REGISTRANT_3 = "33333333-3333-4333-8333-333333333333";

function selectionEvent(
  overrides: Partial<OrganizerEventFixture> = {},
): OrganizerEventFixture {
  return organizerEventFixture({
    id: EVENT_ID,
    title: "Seminar Karier Teknologi",
    category: "SEMINAR",
    status: "PUBLISHED",
    displayStatus: "OPEN",
    publishedAt: "2026-11-10T02:00:00.000Z",
    eventDate: "2030-06-01T02:00:00.000Z",
    registrationDeadline: "2030-05-25T16:59:00.000Z",
    maxQuota: 3,
    currentRegistered: 1,
    pendingCount: 2,
    hasRegistrations: true,
    requiresSelection: true,
    ...overrides,
  });
}

function registrant(
  id: string,
  status: "PENDING" | "REGISTERED" | "REJECTED" | "CANCELLED" | "ATTENDED",
  registrationDate: string,
  fullName: string,
) {
  return registrantFixture({
    id,
    status,
    registrationDate,
    student: {
      fullName,
      email: `${fullName.toLowerCase().replace(/[^a-z]+/g, ".")}@univ.ac.id`,
      nim: "2206012345",
    },
  });
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => {
  resetMockOrganizerEvents();
  resetMockRegistrants();
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:mock"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});
afterEach(() => {
  resetMockOrganizerEvents();
  resetMockRegistrants();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("getRegistrants (A-31)", () => {
  it("mengembalikan counts, meta.event, dan urutan PENDING lebih dulu", async () => {
    seedMockOrganizerEvent(selectionEvent());
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        MOCK_REGISTRANT_ID,
        "PENDING",
        "2026-11-19T07:00:00.000Z",
        "Budi Santoso",
      ),
    );
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        REGISTRANT_2,
        "REGISTERED",
        "2026-11-20T07:00:00.000Z",
        "Citra Lestari",
      ),
    );
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        REGISTRANT_3,
        "REJECTED",
        "2026-11-21T07:00:00.000Z",
        "Dewi Anggraini",
      ),
    );

    const result = await getRegistrants(EVENT_ID);

    expect(result.data.map((item) => item.student.fullName)).toEqual([
      "Budi Santoso",
      "Dewi Anggraini",
      "Citra Lestari",
    ]);
    expect(readRegistrantCounts(result.meta)).toEqual({
      all: 3,
      PENDING: 1,
      REGISTERED: 1,
      REJECTED: 1,
      CANCELLED: 0,
    });
    expect(readRegistrantEvent(result.meta)).toMatchObject({
      id: EVENT_ID,
      title: "Seminar Karier Teknologi",
      requiresSelection: true,
      maxQuota: 3,
      currentRegistered: 1,
      displayStatus: "OPEN",
    });
  });

  it("memfilter REGISTERED termasuk ATTENDED tanpa mengubah counts", async () => {
    seedMockOrganizerEvent(selectionEvent());
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        MOCK_REGISTRANT_ID,
        "ATTENDED",
        "2026-11-20T07:00:00.000Z",
        "Hadir Satu",
      ),
    );
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        REGISTRANT_2,
        "PENDING",
        "2026-11-21T07:00:00.000Z",
        "Menunggu Satu",
      ),
    );

    const result = await getRegistrants(EVENT_ID, { status: "REGISTERED" });

    expect(result.data).toHaveLength(1);
    expect(result.meta.counts).toMatchObject({ all: 2, REGISTERED: 1 });
  });

  it("membagi halaman sesuai pageSize", async () => {
    seedMockOrganizerEvent(selectionEvent());
    for (let index = 0; index < 3; index += 1) {
      seedMockRegistrant(
        EVENT_ID,
        registrant(
          `44444444-4444-4444-8444-44444444444${index}`,
          "PENDING",
          `2026-11-2${index}T07:00:00.000Z`,
          `Pendaftar ${index + 1}`,
        ),
      );
    }

    const result = await getRegistrants(EVENT_ID, { page: 2, pageSize: 2 });

    expect(result.data).toHaveLength(1);
    expect(result.meta).toMatchObject({
      page: 2,
      pageSize: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("mengembalikan 404 bila acara bukan milik pemanggil", async () => {
    await expect(
      getRegistrants("99999999-9999-4999-8999-999999999999"),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });

  it("mengabaikan counts dan meta.event yang tidak lengkap", () => {
    expect(
      readRegistrantCounts({
        page: 1,
        pageSize: 20,
        totalItems: 1,
        totalPages: 1,
        counts: { all: 1 },
      }),
    ).toBeNull();
    expect(
      readRegistrantCounts({
        page: 1,
        pageSize: 20,
        totalItems: 0,
        totalPages: 1,
      }),
    ).toBeNull();
    expect(
      readRegistrantEvent({
        page: 1,
        pageSize: 20,
        totalItems: 0,
        totalPages: 1,
        event: { id: EVENT_ID, title: "Tanpa skema" },
      }),
    ).toBeNull();
  });
});

describe("acceptRegistrant (A-32)", () => {
  it("mengubah PENDING menjadi REGISTERED dan menambah kuota", async () => {
    seedMockOrganizerEvent(selectionEvent());
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        MOCK_REGISTRANT_ID,
        "PENDING",
        "2026-11-20T07:00:00.000Z",
        "Budi Santoso",
      ),
    );

    const decided = await acceptRegistrant(EVENT_ID, MOCK_REGISTRANT_ID);

    expect(decided.status).toBe("REGISTERED");
    expect(decided.decidedAt).not.toBeNull();

    const event = getMockOrganizerEvents().find((item) => item.id === EVENT_ID);
    expect(event?.currentRegistered).toBe(2);
    expect(event?.pendingCount).toBe(1);
  });

  it("menolak dengan QUOTA_FULL saat kursi terakhir sudah terisi", async () => {
    seedMockOrganizerEvent(
      selectionEvent({ maxQuota: 1, currentRegistered: 1, pendingCount: 1 }),
    );
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        MOCK_REGISTRANT_ID,
        "PENDING",
        "2026-11-20T07:00:00.000Z",
        "Budi Santoso",
      ),
    );

    await expect(
      acceptRegistrant(EVENT_ID, MOCK_REGISTRANT_ID),
    ).rejects.toMatchObject({
      status: 409,
      code: "QUOTA_FULL",
      message: "Kuota sudah penuh.",
    });
  });

  it("menolak bila acara tanpa seleksi", async () => {
    seedMockOrganizerEvent(selectionEvent({ requiresSelection: false }));
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        MOCK_REGISTRANT_ID,
        "PENDING",
        "2026-11-20T07:00:00.000Z",
        "Budi Santoso",
      ),
    );

    await expect(
      acceptRegistrant(EVENT_ID, MOCK_REGISTRANT_ID),
    ).rejects.toMatchObject({ status: 409, code: "SELECTION_NOT_ENABLED" });
  });

  it("menolak pendaftar yang sudah diputuskan", async () => {
    seedMockOrganizerEvent(selectionEvent());
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        MOCK_REGISTRANT_ID,
        "REGISTERED",
        "2026-11-20T07:00:00.000Z",
        "Budi Santoso",
      ),
    );

    await expect(
      acceptRegistrant(EVENT_ID, MOCK_REGISTRANT_ID),
    ).rejects.toMatchObject({ status: 409, code: "REGISTRATION_NOT_PENDING" });
  });

  it("menolak pada acara dibatalkan dan acara selesai", async () => {
    seedMockOrganizerEvent(
      selectionEvent({ status: "CANCELLED", displayStatus: "CANCELLED" }),
    );
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        MOCK_REGISTRANT_ID,
        "PENDING",
        "2026-11-20T07:00:00.000Z",
        "Budi Santoso",
      ),
    );

    await expect(
      acceptRegistrant(EVENT_ID, MOCK_REGISTRANT_ID),
    ).rejects.toMatchObject({ status: 409, code: "EVENT_CANCELLED" });

    seedMockOrganizerEvent(
      selectionEvent({ eventDate: "2020-01-01T02:00:00.000Z" }),
    );

    await expect(
      acceptRegistrant(EVENT_ID, MOCK_REGISTRANT_ID),
    ).rejects.toMatchObject({ status: 409, code: "EVENT_ENDED" });
  });

  it("mengembalikan 404 untuk pendaftar yang tidak ada", async () => {
    seedMockOrganizerEvent(selectionEvent());

    await expect(
      acceptRegistrant(EVENT_ID, MOCK_REGISTRANT_ID),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});

describe("rejectRegistrant (A-33)", () => {
  it("menyimpan catatan dan tidak mengubah kuota", async () => {
    seedMockOrganizerEvent(selectionEvent());
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        MOCK_REGISTRANT_ID,
        "PENDING",
        "2026-11-20T07:00:00.000Z",
        "Budi Santoso",
      ),
    );

    const decided = await rejectRegistrant(EVENT_ID, MOCK_REGISTRANT_ID, {
      note: "  Kuota divisi sudah terpenuhi.  ",
    });

    expect(decided.status).toBe("REJECTED");
    expect(decided.decisionNote).toBe("Kuota divisi sudah terpenuhi.");

    const event = getMockOrganizerEvents().find((item) => item.id === EVENT_ID);
    expect(event?.currentRegistered).toBe(1);
    expect(event?.pendingCount).toBe(1);
  });

  it("menerima tanpa catatan", async () => {
    seedMockOrganizerEvent(selectionEvent());
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        MOCK_REGISTRANT_ID,
        "PENDING",
        "2026-11-20T07:00:00.000Z",
        "Budi Santoso",
      ),
    );

    const decided = await rejectRegistrant(EVENT_ID, MOCK_REGISTRANT_ID);

    expect(decided.status).toBe("REJECTED");
    expect(decided.decisionNote).toBeNull();
  });

  it("menolak catatan lebih dari 1.000 karakter", async () => {
    seedMockOrganizerEvent(selectionEvent());
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        MOCK_REGISTRANT_ID,
        "PENDING",
        "2026-11-20T07:00:00.000Z",
        "Budi Santoso",
      ),
    );

    const error = await rejectRegistrant(EVENT_ID, MOCK_REGISTRANT_ID, {
      note: "a".repeat(1_001),
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 422, code: "VALIDATION_FAILED" });
  });
});

describe("downloadRegistrantExport (A-34)", () => {
  it("mengunduh CSV dengan BOM, judul kolom, dan sel aman", async () => {
    seedMockOrganizerEvent(selectionEvent());
    seedMockRegistrant(
      EVENT_ID,
      registrantFixture({
        id: MOCK_REGISTRANT_ID,
        status: "REGISTERED",
        registrationDate: "2026-11-20T07:20:00.000Z",
        decisionNote: "=Halo",
        dynamicFormResponses: { alasan: "=SUM(A1)" },
        student: {
          fullName: "Budi Santoso",
          email: "budi@univ.ac.id",
          nim: "2206012345",
        },
      }),
    );

    const response = await fetch(
      apiUrl(`/organizer/events/${EVENT_ID}/registrations/export`, {
        format: "csv",
      }),
    );
    const bytes = new Uint8Array(await response.arrayBuffer());
    const text = new TextDecoder().decode(bytes);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/csv");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Disposition")).toMatch(
      /^attachment; filename="pendaftar-seminar-karier-teknologi-\d{8}\.csv"$/,
    );
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(text).toContain(
      "No,Nama,Email,NIM,Status,Tanggal Daftar (WIB),Catatan Seleksi,Alasan bergabung",
    );
    expect(text).toContain(
      "1,Budi Santoso,budi@univ.ac.id,2206012345,Diterima,2026-11-20 14:20,'=Halo,'=SUM(A1)",
    );
  });

  it("meneruskan filter status dan memakai MIME spreadsheet untuk xlsx", async () => {
    seedMockOrganizerEvent(selectionEvent());
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        MOCK_REGISTRANT_ID,
        "PENDING",
        "2026-11-20T07:20:00.000Z",
        "Budi Santoso",
      ),
    );
    seedMockRegistrant(
      EVENT_ID,
      registrant(
        REGISTRANT_2,
        "REGISTERED",
        "2026-11-21T07:20:00.000Z",
        "Citra Lestari",
      ),
    );

    const response = await fetch(
      apiUrl(`/organizer/events/${EVENT_ID}/registrations/export`, {
        format: "xlsx",
        status: "REGISTERED",
      }),
    );
    const text = await response.text();

    expect(response.headers.get("Content-Type")).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(response.headers.get("Content-Disposition")).toContain(".xlsx");
    expect(text).toContain("Citra Lestari");
    expect(text).not.toContain("Budi Santoso");
  });

  it("mengembalikan nama berkas dari Content-Disposition", async () => {
    seedMockOrganizerEvent(selectionEvent());

    const result = await downloadRegistrantExport(EVENT_ID, "csv");

    expect(result.filename).toMatch(
      /^pendaftar-seminar-karier-teknologi-\d{8}\.csv$/,
    );
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  });

  it("menolak format yang tidak dikenal dan acara yang tidak ada", async () => {
    seedMockOrganizerEvent(selectionEvent());

    await expect(
      fetch(
        apiUrl(`/organizer/events/${EVENT_ID}/registrations/export`, {
          format: "pdf",
        }),
      ).then((response) => response.status),
    ).resolves.toBe(422);

    await expect(
      downloadRegistrantExport("99999999-9999-4999-8999-999999999999", "csv"),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});
