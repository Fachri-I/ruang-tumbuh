// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { RegistrationStatus } from "@ruang-tumbuh/shared";
import {
  EVENT_DETAILS,
  MOCK_REGISTRATION_ID,
  mockTicketCode,
  studentRegistrationFixture,
  type EventDetailFixture,
  type StudentRegistrationFixture,
} from "@/mocks/fixtures";
import {
  resetMockEventDetails,
  resetMockRegistrations,
  seedMockRegistration,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { TicketView } from "./ticket-view";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const API = "*/api/v1";
const SEMINAR_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function eventById(eventId: string): EventDetailFixture {
  const event = EVENT_DETAILS.find((item) => item.id === eventId);

  if (!event) throw new Error(`Fixture acara ${eventId} tidak ada.`);

  return event;
}

function seed(status: RegistrationStatus): StudentRegistrationFixture {
  const registration = studentRegistrationFixture(SEMINAR_ID, status, {
    id: MOCK_REGISTRATION_ID,
    decisionNote:
      status === "REJECTED" ? "Kuota prioritas angkatan 2024." : null,
  });

  seedMockRegistration(registration);

  return registration;
}

function renderTicket(registrationId = MOCK_REGISTRATION_ID) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<TicketView registrationId={registrationId} />, {
    wrapper: Wrapper,
  });
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  server.resetHandlers();
  resetMockRegistrations();
  resetMockEventDetails();
});

afterAll(() => {
  server.close();
});

describe("TicketView (P-09)", () => {
  it("menampilkan tiket tersedia dengan data peserta, kode, dan QR", async () => {
    seed("REGISTERED");
    renderTicket();

    expect(
      await screen.findByRole("heading", { name: "Pendaftaran Diterima" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Seminar Karier: Jalur Beasiswa Luar Negeri",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Nabila Rahma")).toBeInTheDocument();
    expect(screen.getByText("2206012345")).toBeInTheDocument();

    const code = mockTicketCode(MOCK_REGISTRATION_ID);

    expect(screen.getByText(code)).toBeInTheDocument();
    expect(
      await screen.findByRole("img", { name: `Kode QR tiket ${code}` }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Unduh PDF" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Salin Kode" }),
    ).toBeInTheDocument();
  });

  it("menampilkan state menunggu seleksi tanpa kode tiket", async () => {
    seed("PENDING");
    renderTicket();

    expect(
      await screen.findByRole("heading", { name: "Menunggu Seleksi" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Tiket tersedia setelah pendaftaran Anda diterima."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: /Kode QR tiket/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Salin Kode" }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan penolakan beserta catatan penyelenggara", async () => {
    seed("REJECTED");
    renderTicket();

    expect(
      await screen.findByRole("heading", { name: "Pendaftaran Ditolak" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Kuota prioritas angkatan 2024."),
    ).toBeInTheDocument();
    expect(screen.getByText("Tiket tidak berlaku.")).toBeInTheDocument();
  });

  it("menampilkan tiket tidak berlaku untuk pendaftaran yang dibatalkan", async () => {
    seed("CANCELLED");
    renderTicket();

    expect(
      await screen.findByRole("heading", { name: "Pendaftaran Dibatalkan" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Tiket tidak berlaku")).toBeInTheDocument();
  });

  it("mengutamakan state acara dibatalkan dan menampilkan alasannya", async () => {
    const cancelledEvent: EventDetailFixture = {
      ...eventById(SEMINAR_ID),
      status: "CANCELLED",
      displayStatus: "CANCELLED",
      cancellationReason: "Ruangan dipakai untuk kegiatan lain.",
    };

    seedMockRegistration({
      ...studentRegistrationFixture(SEMINAR_ID, "REGISTERED", {
        id: MOCK_REGISTRATION_ID,
      }),
      event: cancelledEvent,
    });

    renderTicket();

    expect(
      await screen.findByRole("heading", { name: "Acara Dibatalkan" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ruangan dipakai untuk kegiatan lain."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^RT-/)).not.toBeInTheDocument();
  });

  it("menampilkan tiket tidak ditemukan untuk 404", async () => {
    renderTicket();

    expect(
      await screen.findByRole("heading", { name: "Tiket tidak ditemukan" }),
    ).toBeInTheDocument();
  });

  it("menampilkan tiket tidak ditemukan untuk ID tidak sah tanpa memanggil API", async () => {
    renderTicket("bukan-uuid");

    expect(
      await screen.findByRole("heading", { name: "Tiket tidak ditemukan" }),
    ).toBeInTheDocument();
  });

  it("menampilkan galat A-17 selain 404 dengan tombol coba lagi", async () => {
    server.use(
      http.get(`${API}/student/registrations/:registrationId`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL_ERROR",
              message: "Terjadi kesalahan pada server.",
              requestId: "mock-request",
            },
          },
          { status: 500 },
        ),
      ),
    );

    renderTicket();

    expect(await screen.findByText("Gagal memuat data")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Coba lagi" }),
    ).toBeInTheDocument();
  });
});
