// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CATALOG, type EventSummaryFixture } from "@/mocks/fixtures";
import { qk } from "@/lib/api/query-keys";
import type { ApiMeta } from "@/lib/api/client";
import { CatalogView } from "./catalog-view";

function renderView(
  data: EventSummaryFixture[] = CATALOG,
  meta: ApiMeta = {
    page: 1,
    pageSize: 12,
    totalItems: data.length,
    totalPages: 1,
  },
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(qk.catalog({ page: 1 }), { data, meta });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<CatalogView />, { wrapper: Wrapper });
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("CatalogView", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("menampilkan kartu, jumlah kegiatan dinamis, dan paginasi dari data server", () => {
    renderView(CATALOG, {
      page: 1,
      pageSize: 12,
      totalItems: 27,
      totalPages: 3,
    });

    expect(
      screen.getByRole("heading", { name: "Kegiatan terbaru" }),
    ).toBeInTheDocument();
    // Menampilkan counter dinamis sesuai jumlah kegiatan aktif
    expect(screen.getByText(`Menampilkan ${CATALOG.length} kegiatan`)).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /Seminar Karier/ })[0],
    ).toHaveAttribute("href", `/events/${CATALOG[0]?.id}`);
    expect(screen.getByRole("button", { name: "Sebelumnya" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Berikutnya" })).toBeEnabled();
    expect(screen.getByText("Halaman 1 dari 3")).toBeInTheDocument();
  });

  it("menampilkan keadaan kosong sesuai microcopy UIUX saat tidak ada kegiatan", () => {
    renderView([], {
      page: 1,
      pageSize: 12,
      totalItems: 0,
      totalPages: 1,
    });

    expect(
      screen.getByText("Belum ada kegiatan yang membuka pendaftaran"),
    ).toBeInTheDocument();
    expect(screen.getByText("Menampilkan 0 kegiatan")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Berikutnya" }),
    ).not.toBeInTheDocument();
  });

  it("memuat halaman dari URL memakai A-11", async () => {
    window.history.replaceState(null, "", "/?page=2");

    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        data: [CATALOG[0]],
        meta: { page: 2, pageSize: 12, totalItems: 13, totalPages: 2 },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderView();

    expect(
      await screen.findByText("Menampilkan 1 kegiatan"),
    ).toBeInTheDocument();
    expect(screen.getByText("Halaman 2 dari 2")).toBeInTheDocument();

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(url).toBe("http://localhost:4000/api/v1/events?page=2&pageSize=12");
  });

  it("memperbarui URL dengan pushState saat halaman berganti", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        data: [CATALOG[0]],
        meta: { page: 2, pageSize: 12, totalItems: 13, totalPages: 2 },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderView(CATALOG, {
      page: 1,
      pageSize: 12,
      totalItems: 27,
      totalPages: 3,
    });

    await user.click(screen.getByRole("button", { name: "Berikutnya" }));

    expect(window.location.search).toBe("?page=2");
    expect(await screen.findByText("Halaman 2 dari 2")).toBeInTheDocument();
  });

  it("menampilkan galat A-11 pada halaman klien", async () => {
    window.history.replaceState(null, "", "/?page=3");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(500, {
          error: {
            code: "INTERNAL_ERROR",
            message: "Terjadi kesalahan pada server.",
            requestId: "req-9",
          },
        }),
      ),
    );

    renderView();

    expect(await screen.findByText("Gagal memuat data")).toBeInTheDocument();
    expect(
      screen.getByText("Terjadi kesalahan pada server."),
    ).toBeInTheDocument();
    expect(screen.getByText("req-9")).toBeInTheDocument();
  });

  it("memfilter kegiatan berdasarkan kategori saat pill diklik", () => {
    renderView(CATALOG);

    const workshopTab = screen.getByRole("tab", { name: "Workshop" });
    fireEvent.click(workshopTab);

    expect(workshopTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Menampilkan 1 kegiatan")).toBeInTheDocument();
    expect(screen.getByText(/Workshop Desain Poster/)).toBeInTheDocument();
    expect(screen.queryByText(/Seminar Karier/)).not.toBeInTheDocument();
  });

  it("melakukan live search dengan debounce dan menyaring judul, penyelenggara, atau lokasi", async () => {
    vi.useFakeTimers();
    renderView(CATALOG);

    const searchInput = screen.getByPlaceholderText(
      "Cari acara, seminar, atau organisasi...",
    );

    fireEvent.change(searchInput, { target: { value: "Aula Kampus 3" } });

    // Sebelum debounce 250ms selesai
    expect(screen.getByText(`Menampilkan ${CATALOG.length} kegiatan`)).toBeInTheDocument();

    // Jalankan debounce timer
    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(screen.getByText("Menampilkan 1 kegiatan")).toBeInTheDocument();
    expect(screen.getByText(/Seminar Karier/)).toBeInTheDocument();

    // Hapus pencarian dengan tombol X
    const clearBtn = screen.getByRole("button", { name: "Hapus pencarian" });
    fireEvent.click(clearBtn);

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(screen.getByText(`Menampilkan ${CATALOG.length} kegiatan`)).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("menampilkan empty state khusus saat hasil pencarian atau filter tidak ditemukan dan dapat di-reset", () => {
    vi.useFakeTimers();
    renderView(CATALOG);

    const searchInput = screen.getByPlaceholderText(
      "Cari acara, seminar, atau organisasi...",
    );

    fireEvent.change(searchInput, { target: { value: "KataKunciTidakAda123" } });

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(screen.getByText("Kegiatan tidak ditemukan")).toBeInTheDocument();
    expect(
      screen.getByText(/Tidak ada kegiatan yang sesuai dengan kata kunci/),
    ).toBeInTheDocument();

    const resetBtn = screen.getByRole("button", {
      name: "Reset Pencarian & Filter",
    });
    fireEvent.click(resetBtn);

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(screen.getByText(`Menampilkan ${CATALOG.length} kegiatan`)).toBeInTheDocument();
    expect(screen.getByText(/Seminar Karier/)).toBeInTheDocument();
    vi.useRealTimers();
  });
});
