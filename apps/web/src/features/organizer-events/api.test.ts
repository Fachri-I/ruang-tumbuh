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
  getMockOrganizerEvents,
  resetMockOrganizerEvents,
  seedMockOrganizerEvent,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import {
  cancelEvent,
  deleteEvent,
  getOrganizerEvents,
  readOrganizerEventCounts,
} from "./api";

const API = "*/api/v1";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => clearMockOrganizerEvents());
afterEach(() => {
  resetMockOrganizerEvents();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("getOrganizerEvents (A-24)", () => {
  it("mengirim tab dan mengembalikan counts per status", async () => {
    seedMockOrganizerEvent(organizerEventFixture({ title: "Draf Satu" }));
    seedMockOrganizerEvent(
      organizerEventFixture({
        id: "88888888-8888-4888-8888-888888888888",
        title: "Seminar Terbit",
        category: "SEMINAR",
        status: "PUBLISHED",
        displayStatus: "OPEN",
        eventDate: "2027-06-01T02:00:00.000Z",
        registrationDeadline: "2027-05-25T16:59:00.000Z",
        currentRegistered: 3,
      }),
    );

    const result = await getOrganizerEvents({ tab: "open" });

    expect(result.data.map((event) => event.title)).toEqual(["Seminar Terbit"]);
    expect(result.meta.counts).toMatchObject({
      all: 2,
      draft: 1,
      open: 1,
      closed: 0,
      ended: 0,
      cancelled: 0,
    });
  });

  it("memakai meta cadangan bila proxy tidak mengirim meta", async () => {
    server.use(
      http.get(`${API}/organizer/events`, () =>
        HttpResponse.json({ data: [] }),
      ),
    );

    const result = await getOrganizerEvents({ page: 2 });

    expect(result.meta).toMatchObject({
      page: 2,
      pageSize: 20,
      totalItems: 0,
      totalPages: 1,
    });
  });

  it("mengabaikan counts yang tidak lengkap", () => {
    expect(
      readOrganizerEventCounts({
        page: 1,
        pageSize: 20,
        totalItems: 1,
        totalPages: 1,
        counts: { all: 1 },
      }),
    ).toBeNull();
    expect(
      readOrganizerEventCounts({
        page: 1,
        pageSize: 20,
        totalItems: 0,
        totalPages: 1,
      }),
    ).toBeNull();
  });
});

describe("cancelEvent (A-29)", () => {
  it("mengirim alasan dan mengembalikan notifiedCount", async () => {
    seedMockOrganizerEvent(
      organizerEventFixture({
        id: "99999999-9999-4999-8999-999999999999",
        title: "Acara Terbit",
        status: "PUBLISHED",
        displayStatus: "OPEN",
        eventDate: "2027-06-01T02:00:00.000Z",
        registrationDeadline: "2027-05-25T16:59:00.000Z",
        currentRegistered: 4,
        pendingCount: 1,
      }),
    );

    const result = await cancelEvent("99999999-9999-4999-8999-999999999999", {
      reason: "  Pembicara berhalangan.  ",
    });

    expect(result.notifiedCount).toBe(5);
    expect(result.event.status).toBe("CANCELLED");
    expect(result.event.cancellationReason).toBe("Pembicara berhalangan.");
  });

  it("menolak alasan kosong dengan 422 NOTES_REQUIRED", async () => {
    seedMockOrganizerEvent(organizerEventFixture());

    await expect(
      cancelEvent(getMockOrganizerEvents()[0]!.id, { reason: "   " }),
    ).rejects.toMatchObject({
      status: 422,
      details: [
        expect.objectContaining({ field: "reason", code: "NOTES_REQUIRED" }),
      ],
    });
  });
});

describe("deleteEvent (A-30)", () => {
  it("menghapus draf dan mengembalikan 204", async () => {
    const draft = organizerEventFixture();
    seedMockOrganizerEvent(draft);

    await expect(deleteEvent(draft.id)).resolves.toBeUndefined();
    expect(getMockOrganizerEvents()).toHaveLength(0);
  });

  it("menolak penghapusan acara terbit dengan 409", async () => {
    const published = organizerEventFixture({
      status: "PUBLISHED",
      displayStatus: "OPEN",
      eventDate: "2027-06-01T02:00:00.000Z",
      registrationDeadline: "2027-05-25T16:59:00.000Z",
    });
    seedMockOrganizerEvent(published);

    await expect(deleteEvent(published.id)).rejects.toMatchObject({
      status: 409,
      code: "EVENT_NOT_DELETABLE",
    });
  });
});
