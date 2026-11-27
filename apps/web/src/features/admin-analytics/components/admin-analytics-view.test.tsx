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
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { server } from "@/mocks/server";
import { AdminAnalyticsView } from "./admin-analytics-view";

const API = "*/api/v1";

vi.mock("./signup-chart-lazy", () => ({
  SignupChart: ({ series }: { series: unknown[] }) => (
    <div data-testid="signup-chart" data-points={series.length} />
  ),
}));

function renderView() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(<AdminAnalyticsView />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

function summaryCard(label: string): HTMLElement {
  const heading = screen.getByRole("heading", { name: label });
  const card = heading.closest("article");

  if (!card) throw new Error(`Kartu ${label} tidak ditemukan`);

  return card;
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("AdminAnalyticsView (P-17)", () => {
  it("memakai rentang 7 hari dan menampilkan empat kartu", async () => {
    renderView();

    expect(
      screen.getByRole("heading", { name: "Analitik", level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "7 hari" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    expect(await screen.findByText("Akun baru per hari")).toBeInTheDocument();
    expect(screen.getByTestId("signup-chart")).toHaveAttribute(
      "data-points",
      "7",
    );

    expect(
      within(summaryCard("Mahasiswa baru")).getByText("21"),
    ).toBeInTheDocument();
    expect(
      within(summaryCard("Penyelenggara baru")).getByText("6"),
    ).toBeInTheDocument();
    expect(
      within(summaryCard("Total mahasiswa")).getByText("1.820"),
    ).toBeInTheDocument();
    expect(
      within(summaryCard("Antrean verifikasi")).getByText("48"),
    ).toBeInTheDocument();
    expect(
      within(summaryCard("Antrean verifikasi")).getByText("Perlu tindakan"),
    ).toBeInTheDocument();

    const table = screen.getByRole("table");

    expect(within(table).getByText("Rabu, 28 Okt 2026")).toBeInTheDocument();
    expect(within(table).getByText("Total Periode")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Tabel alternatif aksesibilitas untuk data grafik di atas.",
      ),
    ).toBeInTheDocument();
  });

  it("memuat rentang 30 hari saat tab dipilih", async () => {
    const user = userEvent.setup();
    renderView();

    await screen.findByText("Akun baru per hari");
    await user.click(screen.getByRole("tab", { name: "30 hari" }));

    await waitFor(() =>
      expect(screen.getByTestId("signup-chart")).toHaveAttribute(
        "data-points",
        "30",
      ),
    );
    expect(screen.getByRole("tab", { name: "30 hari" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("menampilkan keadaan kosong pada grafik dan tabel", async () => {
    server.use(
      http.get(`${API}/admin/analytics/daily-signups`, () =>
        HttpResponse.json({
          data: {
            range: {
              from: "2026-10-28",
              to: "2026-10-28",
              timezone: "Asia/Jakarta",
            },
            series: [],
            totals: {
              newStudents: 0,
              newOrganizers: 0,
              totalStudents: 0,
              pendingVerifications: 0,
            },
          },
        }),
      ),
    );

    renderView();

    const messages = await screen.findAllByText(
      "Belum ada data untuk periode ini.",
    );

    expect(messages).toHaveLength(2);
    expect(screen.queryByTestId("signup-chart")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("menampilkan galat muat dan tombol coba lagi", async () => {
    server.use(
      http.get(`${API}/admin/analytics/daily-signups`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL_ERROR",
              message: "Gagal memuat analitik dari server.",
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
      screen.getByText("Gagal memuat analitik dari server."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Coba lagi/ }),
    ).toBeInTheDocument();
  });
});
