// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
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
  getMockOrganizerEvents,
  resetMockOrganizerEvents,
  seedMockOrganizerEvent,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import {
  organizerEventFixture,
  organizerEventListItemFixture,
} from "@/mocks/fixtures";
import { CancelEventDialog } from "./cancel-event-dialog";

const EVENT_ID = "55555555-5555-4555-8555-555555555555";
const API = "*/api/v1";

const OPEN_ITEM = organizerEventListItemFixture({
  id: EVENT_ID,
  title: "Seminar Nasional Kepemimpinan",
  status: "PUBLISHED",
  displayStatus: "OPEN",
  currentRegistered: 3,
  pendingCount: 2,
});

function seedOpenEvent(overrides: Partial<typeof OPEN_ITEM> = {}) {
  seedMockOrganizerEvent(
    organizerEventFixture({
      id: EVENT_ID,
      title: OPEN_ITEM.title,
      status: "PUBLISHED",
      displayStatus: "OPEN",
      eventDate: "2027-06-01T02:00:00.000Z",
      registrationDeadline: "2027-05-25T16:59:00.000Z",
      currentRegistered: 3,
      pendingCount: 2,
    }),
  );

  return { ...OPEN_ITEM, ...overrides };
}

function renderDialog(event = OPEN_ITEM) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const onClose = vi.fn();
  const onCancelled = vi.fn();

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  render(
    <CancelEventDialog
      event={event}
      onClose={onClose}
      onCancelled={onCancelled}
    />,
    { wrapper: Wrapper },
  );

  return { onClose, onCancelled };
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => resetMockOrganizerEvents());
afterEach(() => {
  resetMockOrganizerEvents();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("CancelEventDialog (P-12)", () => {
  it("menolak alasan kosong tanpa memanggil A-29", async () => {
    const user = userEvent.setup();
    const { onClose } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Batalkan acara" }));

    expect(
      screen.getByText("Alasan pembatalan wajib diisi."),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(getMockOrganizerEvents()[0]?.status).toBe("DRAFT");
  });

  it("mengirim alasan dan melaporkan jumlah pemberitahuan", async () => {
    const user = userEvent.setup();
    const { onCancelled, onClose } = renderDialog();
    seedOpenEvent();

    await user.type(
      screen.getByLabelText(/Alasan pembatalan/),
      "Pembicara berhalangan hadir.",
    );
    await user.click(screen.getByRole("button", { name: "Batalkan acara" }));

    await waitFor(() => expect(onCancelled).toHaveBeenCalledTimes(1));

    expect(onCancelled).toHaveBeenCalledWith(
      expect.objectContaining({
        notifiedCount: 5,
        event: expect.objectContaining({
          id: EVENT_ID,
          status: "CANCELLED",
          cancellationReason: "Pembicara berhalangan hadir.",
        }),
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("menampilkan galat 500 umum di dalam dialog", async () => {
    const user = userEvent.setup();
    const { onClose } = renderDialog();
    seedOpenEvent();

    server.use(
      http.post(`${API}/organizer/events/:eventId/cancel`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL_ERROR",
              message: "Layanan sedang gangguan.",
              requestId: "req-cancel",
            },
          },
          { status: 500 },
        ),
      ),
    );

    await user.type(
      screen.getByLabelText(/Alasan pembatalan/),
      "Pembicara berhalangan hadir.",
    );
    await user.click(screen.getByRole("button", { name: "Batalkan acara" }));

    expect(
      await screen.findByText("Layanan sedang gangguan."),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("menampilkan galat jaringan tanpa menutup dialog", async () => {
    const user = userEvent.setup();
    const { onClose } = renderDialog();
    seedOpenEvent();

    server.use(
      http.post(`${API}/organizer/events/:eventId/cancel`, () =>
        HttpResponse.error(),
      ),
    );

    await user.type(
      screen.getByLabelText(/Alasan pembatalan/),
      "Pembicara berhalangan hadir.",
    );
    await user.click(screen.getByRole("button", { name: "Batalkan acara" }));

    expect(
      await screen.findByText("Gagal membatalkan acara. Coba lagi."),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("menutup dialog lewat Escape saat tidak mengirim", async () => {
    const user = userEvent.setup();
    const { onClose } = renderDialog();

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalled();
  });

  it("menampilkan galat 409 di dalam dialog dan tetap terbuka", async () => {
    const user = userEvent.setup();
    const ended = organizerEventListItemFixture({
      ...OPEN_ITEM,
      status: "PUBLISHED",
      displayStatus: "ENDED",
      eventDate: "2026-01-01T02:00:00.000Z",
    });

    const { onClose } = renderDialog(ended);

    seedMockOrganizerEvent(
      organizerEventFixture({
        id: EVENT_ID,
        title: ended.title,
        status: "PUBLISHED",
        displayStatus: "ENDED",
        eventDate: "2026-01-01T02:00:00.000Z",
        registrationDeadline: "2025-12-25T16:59:00.000Z",
      }),
    );

    await user.type(
      screen.getByLabelText(/Alasan pembatalan/),
      "Acara sudah selesai.",
    );
    await user.click(screen.getByRole("button", { name: "Batalkan acara" }));

    expect(
      await screen.findByText(
        "Hanya acara terbit yang belum selesai dapat dibatalkan.",
      ),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { name: "Batalkan acara?" }),
    ).toBeInTheDocument();
  });
});
