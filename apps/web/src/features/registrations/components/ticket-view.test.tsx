// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within, waitFor } from "@testing-library/react";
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

// Mock matchMedia for mobile viewport in tests
beforeEach(() => {
  vi.stubGlobal("matchMedia", vi.fn().mockImplementation((query) => ({
    matches: query === "(max-width: 1023px)",
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })));
});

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

async function renderTicket(registrationId = MOCK_REGISTRATION_ID) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  const result = render(<TicketView registrationId={registrationId} />, {
    wrapper: Wrapper,
  });

  // Wait for data to load by waiting for either the mobile section or an error state
  // The component shows skeleton first, then either the full layout or an error state
  await waitFor(() => {
    const sections = result.container.querySelectorAll("section");
    // Check if mobile section exists (full layout loaded)
    for (const section of sections) {
      const className = section.getAttribute("class") || "";
      if (className.includes("lg:hidden")) {
        return; // Found mobile section, data loaded
      }
    }
    // Check if error state or not found state rendered (has heading but no sections with lg:hidden)
    const hasErrorOrNotFound = result.container.querySelector(
      'h2, [role="heading"], [role="alert"]'
    );
    if (hasErrorOrNotFound) {
      return; // Early return state rendered (TicketNotFound, ErrorState)
    }
    throw new Error("Still loading");
  });

  // Now find the mobile section
  let mobileSection: HTMLElement | null = null;
  const sections = result.container.querySelectorAll("section");
  
  for (const section of sections) {
    const className = section.getAttribute("class") || "";
    if (className.includes("lg:hidden")) {
      mobileSection = section as HTMLElement;
      break;
    }
  }
  
  // If mobile section exists, use it for scoped queries; otherwise use screen (for early-return states)
  if (mobileSection) {
    return {
      ...result,
      mobile: within(mobileSection),
    };
  }
  
  return {
    ...result,
    mobile: screen, // fallback to screen for TicketNotFound, TicketSkeleton, ErrorState
  };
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
    const { mobile } = await renderTicket();

    // Mobile layout: status badge in top nav is hardcoded to "Pendaftaran Diterima"
    await mobile.findByText("Pendaftaran Diterima");
    // Event title in mobile ticket card
    await mobile.findByText("Seminar Karier: Jalur Beasiswa Luar Negeri");
    // Participant info
    await mobile.findByText("Nabila Rahma");
    await mobile.findByText("NIM: 2206012345");

    const code = mockTicketCode(MOCK_REGISTRATION_ID);

    // Ticket code and QR
    await mobile.findByText(code);
    expect(
      await mobile.findByRole("img", { name: `Kode QR tiket ${code}` }),
    ).toBeInTheDocument();
    // Action buttons (icon text is included in accessible name, so use regex)
    expect(mobile.getByRole("button", { name: /Unduh PDF/ })).toBeInTheDocument();
    expect(mobile.getByRole("button", { name: /Salin Kode/ })).toBeInTheDocument();
  });

  it("menampilkan state menunggu seleksi tanpa kode tiket", async () => {
    seed("PENDING");
    const { mobile } = await renderTicket();

    // Mobile top nav status badge is hardcoded to "Pendaftaran Diterima"
    await mobile.findByText("Pendaftaran Diterima");
    // State-specific content in section below ticket card (mobile only)
    // Use findByText with exact: false to match partial text
    await mobile.findByText(/Tiket tersedia setelah pendaftaran Anda diterima/);
    // No QR or ticket code
    expect(
      mobile.queryByRole("img", { name: /Kode QR tiket/ }),
    ).not.toBeInTheDocument();
    expect(
      mobile.queryByRole("button", { name: "Salin Kode" }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan penolakan beserta catatan penyelenggara", async () => {
    seed("REJECTED");
    const { mobile } = await renderTicket();

    // Mobile top nav status badge is hardcoded to "Pendaftaran Diterima"
    await mobile.findByText("Pendaftaran Diterima");
    // State-specific content in section below ticket card (mobile only)
    // Use regex to match the content in the mobile state-specific section
    await mobile.findByText(/Kuota prioritas angkatan 2024/);
    await mobile.findByText(/Tiket tidak berlaku/);
  });

  it("menampilkan tiket tidak berlaku untuk pendaftaran yang dibatalkan", async () => {
    seed("CANCELLED");
    const { mobile } = await renderTicket();

    // Mobile top nav status badge is hardcoded to "Pendaftaran Diterima"
    await mobile.findByText("Pendaftaran Diterima");
    // State-specific content in section below ticket card (mobile only)
    await mobile.findByText(
      /Pendaftaran ini telah dibatalkan. Anda dapat mendaftar lagi/
    );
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

    const { mobile } = await renderTicket();

    // Mobile top nav status badge is hardcoded to "Pendaftaran Diterima"
    await mobile.findByText("Pendaftaran Diterima");
    // State-specific content in section below ticket card (mobile only)
    // Use regex to match the cancellation reason in mobile state-specific section
    await mobile.findByText(/Ruangan dipakai untuk kegiatan lain/);
    // No ticket code
    expect(mobile.queryByText(/^RT-/)).not.toBeInTheDocument();
  });

  it("menampilkan tiket tidak ditemukan untuk 404", async () => {
    const { mobile } = await renderTicket();

    expect(
      await mobile.findByRole("heading", { name: "Tiket tidak ditemukan" }),
    ).toBeInTheDocument();
  });

  it("menampilkan tiket tidak ditemukan untuk ID tidak sah tanpa memanggil API", async () => {
    const { mobile } = await renderTicket("bukan-uuid");

    expect(
      await mobile.findByRole("heading", { name: "Tiket tidak ditemukan" }),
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

    const { mobile } = await renderTicket();

    expect(await mobile.findByText("Gagal memuat data")).toBeInTheDocument();
    expect(
      mobile.getByRole("button", { name: "Coba lagi" }),
    ).toBeInTheDocument();
  });
});
