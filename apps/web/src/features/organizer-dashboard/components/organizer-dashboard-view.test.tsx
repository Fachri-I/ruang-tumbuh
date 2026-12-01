// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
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
import { ORGANIZER_ACCOUNT, organizerEventFixture } from "@/mocks/fixtures";
import {
  clearMockOrganizerEvents,
  resetMockOrganizerEvents,
  seedMockOrganizerEvent,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { qk } from "@/lib/api/query-keys";
import { OrganizerDashboardView } from "./organizer-dashboard-view";

const API = "*/api/v1";

const { push, pathname } = vi.hoisted(() => ({
  push: vi.fn(),
  pathname: { current: "/organizer/dashboard" },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
  useRouter: () => ({ push }),
}));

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

function renderView() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  client.setQueryData(qk.session(), ORGANIZER_ACCOUNT);

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<OrganizerDashboardView />, { wrapper: Wrapper });
}

function seedDashboardEvents() {
  seedMockOrganizerEvent(
    organizerEventFixture({
      id: "11111111-1111-4111-8111-111111111111",
      title: "Seminar Karier Teknologi",
      status: "PUBLISHED",
      displayStatus: "OPEN",
      eventDate: "2030-06-01T02:00:00.000Z",
      registrationDeadline: "2030-05-25T16:59:00.000Z",
      maxQuota: 25,
      currentRegistered: 9,
      pendingCount: 2,
      updatedAt: "2026-11-21T02:00:00.000Z",
    }),
  );
  seedMockOrganizerEvent(
    organizerEventFixture({
      id: "22222222-2222-4222-8222-222222222222",
      title: "Draf Kepanitiaan",
      status: "DRAFT",
      displayStatus: "DRAFT",
      eventDate: null,
      registrationDeadline: null,
      maxQuota: null,
      currentRegistered: 0,
      pendingCount: 0,
      updatedAt: "2026-11-20T02:00:00.000Z",
    }),
  );
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => clearMockOrganizerEvents());
afterEach(() => {
  resetMockOrganizerEvents();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("OrganizerDashboardView (P-19)", () => {
  it("menampilkan sapaan, empat kartu, dan acara terbaru", async () => {
    seedDashboardEvents();
    renderView();

    expect(
      await screen.findByRole("heading", {
        name: "Halo, HMJ Ekonomi Syariah UIN Walisongo",
        level: 1,
      }),
    ).toBeInTheDocument();

    // Stat cards render both desktop and mobile labels -> 2 each
    // Use findAllByText to wait for async data load
    await screen.findAllByText("Total acara");
    expect(screen.getAllByText("Total acara")).toHaveLength(2);
    expect(screen.getAllByText("Total terdaftar")).toHaveLength(2);
    expect(screen.getAllByText("Menunggu seleksi")).toHaveLength(2);
    expect(screen.getAllByText("Acara dibuka")).toHaveLength(2);
    // Value "2" for totalEvents appears in the stat card
    expect(screen.getAllByText("2").length).toBeGreaterThanOrEqual(1);
    // Recent events - component renders both desktop and mobile -> 2 links per event
    const eventLinks = screen.getAllByRole("link", { name: /Seminar Karier Teknologi/ });
    expect(eventLinks.length).toBe(2);
    expect(eventLinks[0]).toHaveAttribute(
      "href",
      "/organizer/events/11111111-1111-4111-8111-111111111111/registrations",
    );
    expect(screen.getAllByText("9 / 25 terisi")).toHaveLength(2);
    // Tombol Buat acara dihapus dari dasbor penyelenggara (dipusatkan di menu Acara Saya)
    expect(screen.queryByRole("link", { name: /Buat acara/ })).toBeNull();
  });

  it("menampilkan keadaan kosong dengan ajakan membuat acara", async () => {
    renderView();

    expect(await screen.findByText("Belum ada acara")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Mulai publikasikan kegiatan kampus Anda dan jangkau lebih banyak mahasiswa.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Buat acara/ }),
    ).toHaveAttribute("href", "/organizer/events/new");
    expect(screen.queryByText("Acara terbaru")).toBeInTheDocument();
  });

  it("menampilkan galat muat dan tombol coba lagi", async () => {
    server.use(
      http.get(`${API}/organizer/dashboard`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL",
              message: "Gagal memuat dasbor dari server.",
              requestId: "req-500",
            },
          },
          { status: 500 },
        ),
      ),
    );

    renderView();

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(
      screen.getByText("Gagal memuat dasbor dari server."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Coba lagi/ }),
    ).toBeInTheDocument();
  });
});
