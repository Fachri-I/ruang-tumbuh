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
  organizerEventFixture,
  type OrganizerEventFixture,
} from "@/mocks/fixtures";
import {
  clearMockOrganizerEvents,
  resetMockOrganizerEvents,
  seedMockOrganizerEvent,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { OrganizerEventsView } from "./organizer-events-view";

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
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

const API = "*/api/v1";

function publishedEvent(
  overrides: Partial<OrganizerEventFixture> = {},
): OrganizerEventFixture {
  return organizerEventFixture({
    id: "66666666-6666-4666-8666-666666666666",
    title: "Seminar Nasional Kepemimpinan",
    category: "SEMINAR",
    status: "PUBLISHED",
    displayStatus: "OPEN",
    publishedAt: "2026-11-10T02:00:00.000Z",
    eventDate: "2027-06-01T02:00:00.000Z",
    registrationDeadline: "2027-05-25T16:59:00.000Z",
    currentRegistered: 3,
    pendingCount: 2,
    hasRegistrations: true,
    requiresSelection: false,
    updatedAt: "2026-11-20T02:00:00.000Z",
    ...overrides,
  });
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

  return render(<OrganizerEventsView />, { wrapper: Wrapper });
}

async function tablist() {
  return screen.findByRole("tablist", { name: "Filter status acara" });
}

async function table() {
  return within(await screen.findByRole("table"));
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => {
  clearMockOrganizerEvents();
  window.history.replaceState(null, "", "/organizer/events");
});
afterEach(() => {
  resetMockOrganizerEvents();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("OrganizerEventsView (P-12)", () => {
  it("memuat acara dan menghitung jumlah per tab", async () => {
    const draft = organizerEventFixture({
      title: "Draf Rekrutmen Panitia",
      status: "DRAFT",
      displayStatus: "DRAFT",
    });
    seedMockOrganizerEvent(publishedEvent());
    seedMockOrganizerEvent(draft);

    renderView();

    const tabs = within(await tablist());
    const rows = await table();

    expect(rows.getByText("Draf Rekrutmen Panitia")).toBeInTheDocument();
    expect(rows.getByText("Seminar Nasional Kepemimpinan")).toBeInTheDocument();
    expect(tabs.getByRole("tab", { name: /Semua/ })).toHaveTextContent("2");
    expect(tabs.getByRole("tab", { name: /Draf/ })).toHaveTextContent("1");
    expect(tabs.getByRole("tab", { name: /Dibuka/ })).toHaveTextContent("1");
    expect(screen.getByRole("link", { name: "Buat acara" })).toHaveAttribute(
      "href",
      "/organizer/events/new",
    );
  });

  it("memfilter lewat A-24 dan menyimpan tab di query string", async () => {
    const user = userEvent.setup();
    seedMockOrganizerEvent(publishedEvent());
    seedMockOrganizerEvent(
      organizerEventFixture({ title: "Draf Rekrutmen Panitia" }),
    );

    renderView();
    await (await table()).findByText("Seminar Nasional Kepemimpinan");

    await user.click(
      within(await tablist()).getByRole("tab", { name: /Draf/ }),
    );

    await waitFor(() => {
      expect(window.location.search).toBe("?tab=draft");
    });

    const rows = await table();

    expect(rows.getByText("Draf Rekrutmen Panitia")).toBeInTheDocument();
    await waitFor(() => {
      expect(rows.queryByText("Seminar Nasional Kepemimpinan")).toBeNull();
    });
  });

  it("menampilkan keadaan kosong dengan tindakan Buat acara", async () => {
    renderView();

    expect(await screen.findByText("Belum ada acara")).toBeInTheDocument();

    for (const link of screen.getAllByRole("link", { name: "Buat acara" })) {
      expect(link).toHaveAttribute("href", "/organizer/events/new");
    }
  });

  it("menampilkan keadaan kosong per tab dengan Lihat semua", async () => {
    const user = userEvent.setup();
    seedMockOrganizerEvent(organizerEventFixture({ title: "Draf Satu" }));

    renderView();
    await (await table()).findByText("Draf Satu");

    await user.click(
      within(await tablist()).getByRole("tab", { name: /Selesai/ }),
    );

    expect(
      await screen.findByText("Tidak ada acara dengan status ini"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Lihat semua" }));

    expect(await (await table()).findByText("Draf Satu")).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });

  it("menghapus draf setelah konfirmasi", async () => {
    const user = userEvent.setup();
    const draft = organizerEventFixture({
      title: "Draf Akan Dihapus",
      status: "DRAFT",
      displayStatus: "DRAFT",
    });
    seedMockOrganizerEvent(draft);

    renderView();
    const rows = await table();

    await rows.findByText("Draf Akan Dihapus");

    await user.click(
      rows.getByRole("button", { name: "Hapus Draf Akan Dihapus" }),
    );
    expect(
      screen.getByRole("heading", { name: "Hapus draf?" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Hapus" }));

    expect(await screen.findByText("Draf dihapus.")).toBeInTheDocument();
    expect(await screen.findByText("Belum ada acara")).toBeInTheDocument();
  });

  it("membatalkan acara dengan alasan dan menampilkan jumlah pemberitahuan", async () => {
    const user = userEvent.setup();
    seedMockOrganizerEvent(publishedEvent());

    renderView();
    const rows = await table();

    await rows.findByText("Seminar Nasional Kepemimpinan");

    await user.click(
      rows.getByRole("button", {
        name: "Batalkan Seminar Nasional Kepemimpinan",
      }),
    );
    await user.type(
      screen.getByLabelText(/Alasan pembatalan/),
      "Pembicara berhalangan hadir.",
    );
    await user.click(screen.getByRole("button", { name: "Batalkan acara" }));

    expect(
      await screen.findByText(
        "Acara dibatalkan. 5 pemberitahuan masuk antrean.",
      ),
    ).toBeInTheDocument();
    expect((await screen.findAllByText("Dibatalkan")).length).toBeGreaterThan(
      0,
    );
  });

  it("menampilkan galat muat dan tombol coba lagi", async () => {
    server.use(
      http.get(`${API}/organizer/events`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL_ERROR",
              message: "Layanan sedang gangguan.",
              requestId: "req-1",
            },
          },
          { status: 500 },
        ),
      ),
    );

    renderView();

    expect(await screen.findByText("Gagal memuat data")).toBeInTheDocument();
    expect(screen.getByText("Layanan sedang gangguan.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Coba lagi" }),
    ).toBeInTheDocument();
  });

  it("berpindah halaman lewat paginasi A-24", async () => {
    const user = userEvent.setup();

    for (let index = 0; index < 21; index += 1) {
      seedMockOrganizerEvent(
        organizerEventFixture({
          id: `77777777-7777-4777-8777-${String(index).padStart(12, "0")}`,
          title: `Acara Urut ${String(index + 1).padStart(2, "0")}`,
          updatedAt: `2026-11-${String(21 - index).padStart(2, "0")}T02:00:00.000Z`,
        }),
      );
    }

    renderView();

    expect(await screen.findByText("Halaman 1 dari 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Berikutnya/ }));

    expect(await screen.findByText("Halaman 2 dari 2")).toBeInTheDocument();
    expect(window.location.search).toBe("?page=2");
    expect((await table()).getByText("Acara Urut 21")).toBeInTheDocument();
  });
});
