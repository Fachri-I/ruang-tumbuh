// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
  type OrganizerEventFixture,
} from "@/mocks/fixtures";
import {
  resetMockOrganizerEvents,
  resetMockRegistrants,
  seedMockOrganizerEvent,
  seedMockRegistrant,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { OrganizerRegistrantsView } from "./organizer-registrants-view";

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

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const BASE = `/organizer/events/${EVENT_ID}/registrations`;

function registrantsEvent(
  overrides: Partial<OrganizerEventFixture> = {},
): OrganizerEventFixture {
  return organizerEventFixture({
    id: EVENT_ID,
    title: "Seminar Karier Teknologi",
    category: "SEMINAR",
    status: "PUBLISHED",
    displayStatus: "OPEN",
    publishedAt: "2026-11-10T02:00:00.000Z",
    eventDate: "2030-06-01T02:00:00.000Z",
    registrationDeadline: "2030-05-25T16:59:00.000Z",
    maxQuota: 5,
    currentRegistered: 1,
    pendingCount: 1,
    hasRegistrations: true,
    requiresSelection: true,
    ...overrides,
  });
}

function seedRegistrants() {
  seedMockRegistrant(
    EVENT_ID,
    registrantFixture({
      id: MOCK_REGISTRANT_ID,
      status: "PENDING",
      registrationDate: "2026-11-20T07:20:00.000Z",
      dynamicFormResponses: { alasan: "Ingin belajar langsung dari praktisi." },
      student: {
        fullName: "Budi Santoso",
        email: "budi@univ.ac.id",
        nim: "2206012345",
      },
    }),
  );
  seedMockRegistrant(
    EVENT_ID,
    registrantFixture({
      id: "22222222-2222-4222-8222-222222222222",
      status: "REGISTERED",
      registrationDate: "2026-11-21T07:20:00.000Z",
      student: {
        fullName: "Citra Lestari",
        email: "citra@univ.ac.id",
        nim: null,
      },
    }),
  );
  seedMockRegistrant(
    EVENT_ID,
    registrantFixture({
      id: "33333333-3333-4333-8333-333333333333",
      status: "REJECTED",
      registrationDate: "2026-11-22T07:20:00.000Z",
      decisionNote: "Kuota divisi sudah terpenuhi.",
      student: {
        fullName: "Dewi Anggraini",
        email: "dewi@univ.ac.id",
        nim: "2206011111",
      },
    }),
  );
}

function renderView() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(<OrganizerRegistrantsView eventId={EVENT_ID} />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

async function table() {
  return within(await screen.findByRole("table"));
}

async function tablist() {
  return within(
    await screen.findByRole("tablist", { name: "Filter status pendaftar" }),
  );
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => {
  resetMockOrganizerEvents();
  resetMockRegistrants();
  seedMockOrganizerEvent(registrantsEvent());
  window.history.replaceState(null, "", BASE);
});
afterEach(() => {
  resetMockOrganizerEvents();
  resetMockRegistrants();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("OrganizerRegistrantsView (P-14)", () => {
  it("memuat acara, ringkasan, tab dengan jumlah, dan tabel pendaftar", async () => {
    seedRegistrants();
    renderView();

    expect(
      await screen.findByRole("heading", {
        name: "Pendaftar: Seminar Karier Teknologi",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Dengan seleksi · Kapasitas 5 peserta"),
    ).toBeInTheDocument();

    const tabs = await tablist();

    expect(tabs.getByRole("tab", { name: /Semua/ })).toHaveTextContent("3");
    expect(tabs.getByRole("tab", { name: /Menunggu/ })).toHaveTextContent("1");
    expect(tabs.getByRole("tab", { name: /Diterima/ })).toHaveTextContent("1");
    expect(tabs.getByRole("tab", { name: /Ditolak/ })).toHaveTextContent("1");

    const rows = await table();

    expect(rows.getByText("Budi Santoso")).toBeInTheDocument();
    expect(rows.getByText("Citra Lestari")).toBeInTheDocument();
    expect(rows.getByText("Dewi Anggraini")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ekspor CSV/ })).toBeEnabled();
  });

  it("memfilter lewat A-31 dan menyimpan tab di query string", async () => {
    const user = userEvent.setup();
    seedRegistrants();
    renderView();

    await (await table()).findByText("Budi Santoso");

    await user.click((await tablist()).getByRole("tab", { name: /Menunggu/ }));

    await waitFor(() => expect(window.location.search).toBe("?status=PENDING"));

    const rows = await table();

    expect(rows.getByText("Budi Santoso")).toBeInTheDocument();
    await waitFor(() => expect(rows.queryByText("Citra Lestari")).toBeNull());
  });

  it("menerima pendaftar dan memperbarui daftar", async () => {
    const user = userEvent.setup();
    seedRegistrants();
    renderView();

    await user.click(
      await (
        await table()
      ).findByRole("button", {
        name: "Terima Budi Santoso",
      }),
    );
    expect(
      screen.getByRole("heading", { name: "Terima pendaftar?" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Terima" }));

    expect(
      await screen.findByText(
        "Budi Santoso diterima. Email konfirmasi masuk antrean.",
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        within(screen.getByRole("table")).getAllByText("Diterima").length,
      ).toBeGreaterThanOrEqual(2);
    });
  });

  it("menolak pendaftar dengan catatan", async () => {
    const user = userEvent.setup();
    seedRegistrants();
    renderView();

    await user.click(
      await (
        await table()
      ).findByRole("button", {
        name: "Tolak Budi Santoso",
      }),
    );
    expect(
      screen.getByRole("heading", { name: "Tolak pendaftar?" }),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/Catatan/),
      "Kuota divisi sudah terpenuhi.",
    );
    await user.click(screen.getByRole("button", { name: "Tolak" }));

    expect(
      await screen.findByText(
        "Budi Santoso ditolak. Email pemberitahuan masuk antrean.",
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        within(screen.getByRole("table")).getAllByText("Ditolak").length,
      ).toBeGreaterThanOrEqual(2);
    });
  });

  it("menampilkan keadaan kosong saat belum ada pendaftar", async () => {
    renderView();

    expect(await screen.findByText("Belum ada pendaftar")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Pendaftar yang mendaftar pada acara ini akan muncul di sini.",
      ),
    ).toBeInTheDocument();
  });

  it("menampilkan keadaan kosong per tab dengan tindakan Lihat semua", async () => {
    const user = userEvent.setup();
    seedMockRegistrant(
      EVENT_ID,
      registrantFixture({
        id: MOCK_REGISTRANT_ID,
        status: "PENDING",
        student: {
          fullName: "Budi Santoso",
          email: "budi@univ.ac.id",
          nim: "2206012345",
        },
      }),
    );
    renderView();

    await user.click(
      await (await tablist()).findByRole("tab", { name: /Ditolak/ }),
    );

    expect(
      await screen.findByText("Tidak ada pendaftar dengan status ini"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Lihat semua" }));

    expect(
      await (await table()).findByText("Budi Santoso"),
    ).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });

  it("menampilkan acara tidak ditemukan sebagai keadaan kosong", async () => {
    resetMockOrganizerEvents();
    renderView();

    expect(
      await screen.findByText("Acara tidak ditemukan"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Kembali ke acara saya" }),
    ).toHaveAttribute("href", "/organizer/events");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("berpindah halaman lewat paginasi A-31", async () => {
    const user = userEvent.setup();

    for (let index = 0; index < 21; index += 1) {
      seedMockRegistrant(
        EVENT_ID,
        registrantFixture({
          id: `44444444-4444-4444-8444-${String(index).padStart(12, "0")}`,
          status: "PENDING",
          registrationDate: `2026-11-${String(21 - index).padStart(2, "0")}T07:00:00.000Z`,
          student: {
            fullName: `Pendaftar ${String(index + 1).padStart(2, "0")}`,
            email: `pendaftar${index + 1}@univ.ac.id`,
            nim: null,
          },
        }),
      );
    }

    seedMockOrganizerEvent(registrantsEvent({ pendingCount: 21 }));
    renderView();

    expect(await screen.findByText("Halaman 1 dari 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Berikutnya/ }));

    expect(await screen.findByText("Halaman 2 dari 2")).toBeInTheDocument();
    expect(window.location.search).toBe("?page=2");
    expect(
      await (await table()).findByText("Pendaftar 21"),
    ).toBeInTheDocument();
  });

  it("tidak menampilkan Terima/Tolak pada acara tanpa seleksi", async () => {
    seedMockOrganizerEvent(
      registrantsEvent({ requiresSelection: false, maxQuota: 10 }),
    );
    seedMockRegistrant(
      EVENT_ID,
      registrantFixture({ id: MOCK_REGISTRANT_ID, status: "PENDING" }),
    );
    renderView();

    const rows = await table();
    await rows.findByText("Ahmad Dahlan");

    expect(rows.queryByRole("button", { name: /^Terima/ })).toBeNull();
    expect(rows.queryByRole("button", { name: /^Tolak/ })).toBeNull();
    expect(
      (await tablist()).getByRole("tab", { name: /Menunggu/ }),
    ).toBeInTheDocument();
  });

  it("menandai kuota penuh dan menonaktifkan Terima", async () => {
    seedMockOrganizerEvent(
      registrantsEvent({ currentRegistered: 5, maxQuota: 5 }),
    );
    seedMockRegistrant(
      EVENT_ID,
      registrantFixture({ id: MOCK_REGISTRANT_ID, status: "PENDING" }),
    );
    renderView();

    expect(await screen.findByText("Kuota sudah penuh")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Pendaftar yang menunggu tidak dapat diterima sampai ada kursi kosong.",
      ),
    ).toBeInTheDocument();
    expect(
      await (await table()).findByRole("button", { name: /^Terima/ }),
    ).toBeDisabled();
  });

  it("membuka dialog jawaban dengan label dari skema acara", async () => {
    const user = userEvent.setup();
    seedRegistrants();
    renderView();

    await user.click(
      await (
        await table()
      ).findByRole("button", {
        name: "Lihat jawaban Budi Santoso",
      }),
    );

    expect(
      await screen.findByRole("heading", { name: "Jawaban pendaftar" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Alasan bergabung")).toBeInTheDocument();
    expect(
      screen.getByText("Ingin belajar langsung dari praktisi."),
    ).toBeInTheDocument();
  });
});
