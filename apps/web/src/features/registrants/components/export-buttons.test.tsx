// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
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
import { organizerEventFixture } from "@/mocks/fixtures";
import {
  resetMockOrganizerEvents,
  seedMockOrganizerEvent,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { ExportButtons } from "./export-buttons";

const API = "*/api/v1";
const EVENT_ID = "11111111-1111-4111-8111-111111111111";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => {
  seedMockOrganizerEvent(
    organizerEventFixture({
      id: EVENT_ID,
      status: "PUBLISHED",
      displayStatus: "OPEN",
      eventDate: "2030-06-01T02:00:00.000Z",
      registrationDeadline: "2030-05-25T16:59:00.000Z",
      maxQuota: 10,
      currentRegistered: 2,
      requiresSelection: true,
    }),
  );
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
  server.resetHandlers();
});
afterAll(() => server.close());

describe("ExportButtons (P-14)", () => {
  it("mengunduh CSV dan menampilkan status unduhan", async () => {
    const user = userEvent.setup();

    render(<ExportButtons eventId={EVENT_ID} />);

    await user.click(screen.getByRole("button", { name: /Ekspor CSV/ }));

    expect(
      await screen.findByText("Ekspor CSV disiapkan."),
    ).toBeInTheDocument();
    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  });

  it("mengunduh Excel dengan ekstensi xlsx", async () => {
    const user = userEvent.setup();
    let downloaded = "";

    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloaded = this.download;
    });

    render(<ExportButtons eventId={EVENT_ID} />);

    await user.click(screen.getByRole("button", { name: /Ekspor Excel/ }));

    expect(
      await screen.findByText("Ekspor Excel disiapkan."),
    ).toBeInTheDocument();
    expect(downloaded).toMatch(/^pendaftar-.*\.xlsx$/);
  });

  it("meneruskan status tab aktif ke A-34", async () => {
    const user = userEvent.setup();
    const statuses: Array<string | null> = [];

    server.use(
      http.get(
        `${API}/organizer/events/:eventId/registrations/export`,
        ({ request }) => {
          statuses.push(new URL(request.url).searchParams.get("status"));

          return new HttpResponse("No,Nama\r\n", {
            headers: {
              "Content-Type": "text/csv; charset=utf-8",
              "Content-Disposition": 'attachment; filename="pendaftar.csv"',
            },
          });
        },
      ),
    );

    render(<ExportButtons eventId={EVENT_ID} status="PENDING" />);
    await user.click(screen.getByRole("button", { name: /Ekspor CSV/ }));

    await waitFor(() => expect(statuses).toEqual(["PENDING"]));
  });

  it("menjelaskan 429 beserta waktu tunggu", async () => {
    const user = userEvent.setup();

    server.use(
      http.get(`${API}/organizer/events/:eventId/registrations/export`, () =>
        HttpResponse.json(
          {
            error: {
              code: "RATE_LIMITED",
              message: "Terlalu banyak permintaan.",
              requestId: "req-429",
            },
          },
          { status: 429, headers: { "Retry-After": "30" } },
        ),
      ),
    );

    render(<ExportButtons eventId={EVENT_ID} />);
    await user.click(screen.getByRole("button", { name: /Ekspor CSV/ }));

    expect(
      await screen.findByText(
        "Terlalu banyak permintaan. Coba lagi dalam 30 detik.",
      ),
    ).toBeInTheDocument();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("menampilkan pesan galat lain dari API", async () => {
    const user = userEvent.setup();

    server.use(
      http.get(`${API}/organizer/events/:eventId/registrations/export`, () =>
        HttpResponse.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "Acara tidak ditemukan.",
              requestId: "req-404",
            },
          },
          { status: 404 },
        ),
      ),
    );

    render(<ExportButtons eventId={EVENT_ID} />);
    await user.click(screen.getByRole("button", { name: /Ekspor Excel/ }));

    expect(
      await screen.findByText("Acara tidak ditemukan."),
    ).toBeInTheDocument();
  });
});
