// @vitest-environment jsdom
import { HttpResponse, http } from "msw";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { organizerEventFixture } from "@/mocks/fixtures";
import {
  clearMockOrganizerEvents,
  resetMockOrganizerEvents,
  seedMockOrganizerEvent,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { getOrganizerDashboard } from "./api";

const API = "*/api/v1";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => clearMockOrganizerEvents());
afterEach(() => {
  resetMockOrganizerEvents();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("getOrganizerDashboard (A-23)", () => {
  it("menghitung total, acara dibuka, peserta, dan seleksi menunggu", async () => {
    seedMockOrganizerEvent(
      organizerEventFixture({
        id: "10000000-0000-4000-8000-000000000001",
        title: "Seminar Terbuka",
        status: "PUBLISHED",
        displayStatus: "OPEN",
        eventDate: "2030-06-01T02:00:00.000Z",
        registrationDeadline: "2030-05-25T16:59:00.000Z",
        maxQuota: 100,
        currentRegistered: 7,
        pendingCount: 3,
        updatedAt: "2026-11-20T02:00:00.000Z",
      }),
    );
    seedMockOrganizerEvent(
      organizerEventFixture({
        id: "10000000-0000-4000-8000-000000000002",
        title: "Workshop Penuh",
        status: "PUBLISHED",
        displayStatus: "QUOTA_FULL",
        eventDate: "2030-07-01T02:00:00.000Z",
        registrationDeadline: "2030-06-25T16:59:00.000Z",
        maxQuota: 10,
        currentRegistered: 10,
        pendingCount: 0,
        updatedAt: "2026-11-21T02:00:00.000Z",
      }),
    );
    seedMockOrganizerEvent(
      organizerEventFixture({
        id: "10000000-0000-4000-8000-000000000003",
        title: "Draf Baru",
        status: "DRAFT",
        displayStatus: "DRAFT",
        eventDate: null,
        registrationDeadline: null,
        maxQuota: null,
        currentRegistered: 0,
        pendingCount: 5,
        updatedAt: "2026-11-22T02:00:00.000Z",
      }),
    );
    seedMockOrganizerEvent(
      organizerEventFixture({
        id: "10000000-0000-4000-8000-000000000004",
        title: "Acara Selesai",
        status: "PUBLISHED",
        displayStatus: "ENDED",
        eventDate: "2020-01-01T02:00:00.000Z",
        registrationDeadline: "2019-12-25T16:59:00.000Z",
        maxQuota: 20,
        currentRegistered: 18,
        pendingCount: 4,
        updatedAt: "2026-11-19T02:00:00.000Z",
      }),
    );

    const result = await getOrganizerDashboard();

    expect(result.counts).toEqual({
      totalEvents: 4,
      openEvents: 2,
      totalRegistered: 35,
      // Hanya PENDING pada acara PUBLISHED yang belum ENDED.
      pendingSelection: 3,
    });
    expect(result.recentEvents.map((event) => event.title)).toEqual([
      "Draf Baru",
      "Workshop Penuh",
      "Seminar Terbuka",
      "Acara Selesai",
    ]);
  });

  it("membatasi acara terbaru menjadi lima urut updatedAt menurun", async () => {
    for (let index = 0; index < 6; index += 1) {
      seedMockOrganizerEvent(
        organizerEventFixture({
          id: `20000000-0000-4000-8000-00000000000${index}`,
          title: `Acara ${index + 1}`,
          status: "DRAFT",
          displayStatus: "DRAFT",
          eventDate: null,
          registrationDeadline: null,
          maxQuota: null,
          currentRegistered: 0,
          pendingCount: 0,
          updatedAt: `2026-11-1${index}T02:00:00.000Z`,
        }),
      );
    }

    const result = await getOrganizerDashboard();

    expect(result.recentEvents).toHaveLength(5);
    expect(result.recentEvents.map((event) => event.title)).toEqual([
      "Acara 6",
      "Acara 5",
      "Acara 4",
      "Acara 3",
      "Acara 2",
    ]);
  });

  it("mengembalikan angka nol saat belum ada acara", async () => {
    const result = await getOrganizerDashboard();

    expect(result).toEqual({
      counts: {
        totalEvents: 0,
        openEvents: 0,
        totalRegistered: 0,
        pendingSelection: 0,
      },
      recentEvents: [],
    });
  });

  it("meneruskan 403 ORGANIZER_NOT_APPROVED sebagai ApiError", async () => {
    server.use(
      http.get(`${API}/organizer/dashboard`, () =>
        HttpResponse.json(
          {
            error: {
              code: "ORGANIZER_NOT_APPROVED",
              message: "Organisasi belum terverifikasi.",
              requestId: "req-403",
            },
          },
          { status: 403 },
        ),
      ),
    );

    await expect(getOrganizerDashboard()).rejects.toMatchObject({
      status: 403,
      code: "ORGANIZER_NOT_APPROVED",
    });
  });
});
