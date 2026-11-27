// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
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
  EVENT_DETAILS,
  STUDENT_ACCOUNT,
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
import { RegistrationsView } from "./registrations-view";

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
const WORKSHOP_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const KEPANITIAAN_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

function eventById(eventId: string): EventDetailFixture {
  const event = EVENT_DETAILS.find((item) => item.id === eventId);

  if (!event) throw new Error(`Fixture acara ${eventId} tidak ada.`);

  return event;
}

const PENDING_REGISTRATION = studentRegistrationFixture(SEMINAR_ID, "PENDING", {
  id: "11111111-1111-4111-8111-111111111111",
});

const REGISTERED_REGISTRATION = studentRegistrationFixture(
  WORKSHOP_ID,
  "REGISTERED",
  { id: "22222222-2222-4222-8222-222222222222" },
);

const REJECTED_REGISTRATION = studentRegistrationFixture(
  KEPANITIAAN_ID,
  "REJECTED",
  {
    id: "33333333-3333-4333-8333-333333333333",
    decisionNote: "Kuota prioritas angkatan 2024.",
  },
);

const CANCELLED_EVENT: EventDetailFixture = {
  ...eventById(SEMINAR_ID),
  id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  title: "Bakti Sosial Lingkungan Kampus",
  displayStatus: "OPEN",
  status: "PUBLISHED",
};

const CANCELLED_REGISTRATION: StudentRegistrationFixture = {
  ...studentRegistrationFixture(SEMINAR_ID, "CANCELLED", {
    id: "44444444-4444-4444-8444-444444444444",
  }),
  event: CANCELLED_EVENT,
};

function seedAllStatuses() {
  seedMockRegistration(PENDING_REGISTRATION);
  seedMockRegistration(REGISTERED_REGISTRATION);
  seedMockRegistration(REJECTED_REGISTRATION);
  seedMockRegistration(CANCELLED_REGISTRATION);
}

function renderView() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<RegistrationsView />, { wrapper: Wrapper });
}

async function tablist() {
  return screen.findByRole("tablist", { name: "Filter status pendaftaran" });
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

beforeEach(() => {
  window.history.replaceState(null, "", "/student/registrations");
});

afterEach(() => {
  server.resetHandlers();
  resetMockRegistrations();
  resetMockEventDetails();
});

afterAll(() => {
  server.close();
});

describe("RegistrationsView (P-08)", () => {
  it("menampilkan tab berhitung dan kartu semua status", async () => {
    seedAllStatuses();
    renderView();

    expect(
      await screen.findByRole("heading", { name: "Pendaftaran saya" }),
    ).toBeInTheDocument();

    const tabs = await tablist();

    await waitFor(() =>
      expect(
        within(tabs).getByRole("tab", { name: /Semua/ }),
      ).toHaveTextContent("4"),
    );

    expect(
      await screen.findByText("Seminar Karier: Jalur Beasiswa Luar Negeri"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Workshop Desain Poster dengan Figma"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Open Recruitment Panitia PKKMB 2027"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Bakti Sosial Lingkungan Kampus"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Kuota prioritas angkatan 2024."),
    ).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "Lihat tiket" })).toHaveAttribute(
      "href",
      `/student/registrations/${REGISTERED_REGISTRATION.id}`,
    );
    expect(screen.getByRole("link", { name: "Daftar lagi" })).toHaveAttribute(
      "href",
      `/events/${CANCELLED_EVENT.id}`,
    );
    expect(screen.getAllByRole("button", { name: "Batalkan" })).toHaveLength(2);
  });

  it("memfilter tab dan menampilkan keadaan kosong per filter", async () => {
    const user = userEvent.setup();
    seedMockRegistration(PENDING_REGISTRATION);
    renderView();

    await screen.findByText("Seminar Karier: Jalur Beasiswa Luar Negeri");

    await user.click(
      within(await tablist()).getByRole("tab", { name: /Ditolak/ }),
    );

    expect(
      await screen.findByText("Tidak ada pendaftaran dengan status ini"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Seminar Karier: Jalur Beasiswa Luar Negeri"),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Lihat semua" }));

    expect(
      await screen.findByText("Seminar Karier: Jalur Beasiswa Luar Negeri"),
    ).toBeInTheDocument();
  });

  it("membatalkan pendaftaran lewat dialog lalu menawarkan daftar lagi", async () => {
    const user = userEvent.setup();
    seedMockRegistration(PENDING_REGISTRATION);
    renderView();

    await screen.findByText("Seminar Karier: Jalur Beasiswa Luar Negeri");

    await user.click(screen.getByRole("button", { name: "Batalkan" }));

    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Ya, batalkan" }),
    );

    expect(
      await screen.findByText("Pendaftaran dibatalkan."),
    ).toBeInTheDocument();

    const card = screen
      .getByText("Seminar Karier: Jalur Beasiswa Luar Negeri")
      .closest("article");

    if (!card) throw new Error("Kartu pendaftaran tidak ditemukan.");

    expect(await within(card).findByText("Dibatalkan")).toBeInTheDocument();
    expect(
      within(card).getByRole("link", { name: "Daftar lagi" }),
    ).toHaveAttribute("href", `/events/${SEMINAR_ID}`);
  });

  it("menampilkan alasan acara dibatalkan tanpa aksi tiket", async () => {
    const cancelledEvent: EventDetailFixture = {
      ...eventById(SEMINAR_ID),
      id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      status: "CANCELLED",
      displayStatus: "CANCELLED",
      cancellationReason: "Ruangan dipakai untuk kegiatan lain.",
    };

    seedMockRegistration({
      ...studentRegistrationFixture(SEMINAR_ID, "REGISTERED", {
        id: "55555555-5555-4555-8555-555555555555",
      }),
      event: cancelledEvent,
    });

    renderView();

    expect(await screen.findByText("Acara dibatalkan")).toBeInTheDocument();
    expect(
      screen.getByText("Ruangan dipakai untuk kegiatan lain."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Lihat tiket" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Batalkan" }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan banner verifikasi email dan keadaan kosong", async () => {
    server.use(
      http.get(`${API}/auth/me`, () =>
        HttpResponse.json({
          data: { ...STUDENT_ACCOUNT, emailVerified: false },
        }),
      ),
    );

    renderView();

    expect(
      await screen.findByText("Verifikasi email Anda dulu"),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Belum ada pendaftaran"),
    ).toBeInTheDocument();
  });

  it("menampilkan galat A-16 dengan tombol coba lagi", async () => {
    server.use(
      http.get(`${API}/student/registrations`, () =>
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

    renderView();

    expect(await screen.findByText("Gagal memuat data")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Coba lagi" }),
    ).toBeInTheDocument();
  });
});
