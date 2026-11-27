// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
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
  MOCK_REGISTRANT_ID,
  organizerEventFixture,
  registrantFixture,
} from "@/mocks/fixtures";
import {
  resetMockOrganizerEvents,
  resetMockRegistrants,
  seedMockOrganizerEvent,
  seedMockRegistrant,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import {
  AcceptRegistrantDialog,
  RejectRegistrantDialog,
} from "./registrant-decision-dialog";

const API = "*/api/v1";
const EVENT_ID = "11111111-1111-4111-8111-111111111111";

function seedPendingRegistrant() {
  seedMockOrganizerEvent(
    organizerEventFixture({
      id: EVENT_ID,
      title: "Seminar Karier Teknologi",
      category: "SEMINAR",
      status: "PUBLISHED",
      displayStatus: "OPEN",
      eventDate: "2030-06-01T02:00:00.000Z",
      registrationDeadline: "2030-05-25T16:59:00.000Z",
      maxQuota: 5,
      currentRegistered: 1,
      pendingCount: 1,
      hasRegistrations: true,
      requiresSelection: true,
    }),
  );
  seedMockRegistrant(
    EVENT_ID,
    registrantFixture({ id: MOCK_REGISTRANT_ID, status: "PENDING" }),
  );
}

function renderWithClient(node: ReactNode) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(node, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => {
  resetMockOrganizerEvents();
  resetMockRegistrants();
  seedPendingRegistrant();
});
afterEach(() => {
  resetMockOrganizerEvents();
  resetMockRegistrants();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("AcceptRegistrantDialog (A-32)", () => {
  it("menerima pendaftar dan menutup dialog", async () => {
    const user = userEvent.setup();
    const onDecided = vi.fn();
    const onClose = vi.fn();

    renderWithClient(
      <AcceptRegistrantDialog
        eventId={EVENT_ID}
        registrant={registrantFixture({ id: MOCK_REGISTRANT_ID })}
        currentRegistered={1}
        maxQuota={5}
        onClose={onClose}
        onDecided={onDecided}
      />,
    );

    expect(
      await screen.findByRole("heading", { name: "Terima pendaftar?" }),
    ).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Terima" }));

    expect(onDecided).toHaveBeenCalledWith(
      expect.objectContaining({ status: "REGISTERED" }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("menampilkan QUOTA_FULL di dalam dialog tanpa menutupnya", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    server.use(
      http.post(
        `${API}/organizer/events/:eventId/registrations/:registrationId/accept`,
        () =>
          HttpResponse.json(
            {
              error: {
                code: "QUOTA_FULL",
                message: "Kuota sudah penuh.",
                requestId: "req-quota",
              },
            },
            { status: 409 },
          ),
      ),
    );

    renderWithClient(
      <AcceptRegistrantDialog
        eventId={EVENT_ID}
        registrant={registrantFixture({ id: MOCK_REGISTRANT_ID })}
        currentRegistered={5}
        maxQuota={5}
        onClose={onClose}
        onDecided={vi.fn()}
      />,
    );

    await user.click(await screen.findByRole("button", { name: "Terima" }));

    expect(await screen.findByText("Kuota sudah penuh.")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("menampilkan pesan umum untuk galat tak terduga", async () => {
    const user = userEvent.setup();

    server.use(
      http.post(
        `${API}/organizer/events/:eventId/registrations/:registrationId/accept`,
        () => HttpResponse.error(),
      ),
    );

    renderWithClient(
      <AcceptRegistrantDialog
        eventId={EVENT_ID}
        registrant={registrantFixture({ id: MOCK_REGISTRANT_ID })}
        currentRegistered={1}
        maxQuota={5}
        onClose={vi.fn()}
        onDecided={vi.fn()}
      />,
    );

    await user.click(await screen.findByRole("button", { name: "Terima" }));

    expect(
      await screen.findByText("Gagal menerima pendaftar. Coba lagi."),
    ).toBeInTheDocument();
  });
});

describe("RejectRegistrantDialog (A-33)", () => {
  it("mengirim catatan dan menampilkan hasil penolakan", async () => {
    const user = userEvent.setup();
    const onDecided = vi.fn();
    const onClose = vi.fn();

    renderWithClient(
      <RejectRegistrantDialog
        eventId={EVENT_ID}
        registrant={registrantFixture({ id: MOCK_REGISTRANT_ID })}
        currentRegistered={1}
        maxQuota={5}
        onClose={onClose}
        onDecided={onDecided}
      />,
    );

    await user.type(
      await screen.findByLabelText(/Catatan/),
      "Kuota divisi sudah terpenuhi.",
    );
    await user.click(screen.getByRole("button", { name: "Tolak" }));

    expect(onDecided).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "REJECTED",
        decisionNote: "Kuota divisi sudah terpenuhi.",
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("menolak tanpa catatan bila kolom dikosongkan", async () => {
    const user = userEvent.setup();
    const onDecided = vi.fn();

    renderWithClient(
      <RejectRegistrantDialog
        eventId={EVENT_ID}
        registrant={registrantFixture({ id: MOCK_REGISTRANT_ID })}
        currentRegistered={1}
        maxQuota={5}
        onClose={vi.fn()}
        onDecided={onDecided}
      />,
    );

    await user.click(await screen.findByRole("button", { name: "Tolak" }));

    expect(onDecided).toHaveBeenCalledWith(
      expect.objectContaining({ status: "REJECTED", decisionNote: null }),
    );
  });

  it("mencegah catatan lebih dari 1.000 karakter sebelum mengirim", async () => {
    const user = userEvent.setup();
    const onDecided = vi.fn();

    renderWithClient(
      <RejectRegistrantDialog
        eventId={EVENT_ID}
        registrant={registrantFixture({ id: MOCK_REGISTRANT_ID })}
        currentRegistered={1}
        maxQuota={5}
        onClose={vi.fn()}
        onDecided={onDecided}
      />,
    );

    fireEvent.change(await screen.findByLabelText(/Catatan/), {
      target: { value: "a".repeat(1_001) },
    });
    await user.click(screen.getByRole("button", { name: "Tolak" }));

    expect(
      await screen.findByText(/Catatan maksimal 1.000 karakter/),
    ).toBeInTheDocument();
    expect(onDecided).not.toHaveBeenCalled();
  });
});
