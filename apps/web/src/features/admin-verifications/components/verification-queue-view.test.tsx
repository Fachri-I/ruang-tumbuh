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
  clearMockAdminVerifications,
  createMockAdminVerification,
  resetMockAdminVerifications,
  seedMockAdminVerification,
} from "@/mocks/fixtures";
import { server } from "@/mocks/server";
import { VerificationQueueView } from "./verification-queue-view";

const API = "*/api/v1";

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

  return render(<VerificationQueueView />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => {
  resetMockAdminVerifications();
  window.history.replaceState(null, "", "/verifications");
});
afterEach(() => {
  resetMockAdminVerifications();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("VerificationQueueView (P-15)", () => {
  it("menampilkan banner SLA, hitungan tab, dan antrean terlama", async () => {
    renderView();

    expect(
      await screen.findByRole("heading", { name: "Antrean verifikasi" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("1 pengajuan melewati 2 hari kerja."),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Menunggu/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.getByRole("tab", { name: /Perlu dokumen tambahan/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: /Terverifikasi/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Ditolak/ })).toBeInTheDocument();
    expect(
      (await screen.findAllByText("HIMTI UIN Walisongo")).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Menampilkan/)).toBeInTheDocument();
  });

  it("memakai status dari URL saat dibuka lewat tautan", async () => {
    window.history.replaceState(null, "", "/verifications?status=REJECTED");

    renderView();

    expect(
      (await screen.findAllByText("Komunitas E-Sport Kampus")).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("tab", { name: /Ditolak/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("memuat tab lain dan menulis status ke URL", async () => {
    const user = userEvent.setup();
    renderView();

    await screen.findAllByText("HIMTI UIN Walisongo");
    await user.click(screen.getByRole("tab", { name: /Terverifikasi/ }));

    expect(
      (await screen.findAllByText("HMJ Ekonomi Syariah UIN Walisongo")).length,
    ).toBeGreaterThanOrEqual(1);
    await waitFor(() =>
      expect(window.location.search).toBe("?status=APPROVED"),
    );
  });

  it("menampilkan keadaan kosong dengan ajakan ke tab Menunggu", async () => {
    const user = userEvent.setup();

    server.use(
      http.get(`${API}/admin/verifications`, () =>
        HttpResponse.json({
          data: [],
          meta: {
            page: 1,
            pageSize: 20,
            totalItems: 0,
            totalPages: 1,
            counts: {
              PENDING: 0,
              NEED_MORE_DOCS: 0,
              APPROVED: 0,
              REJECTED: 0,
            },
            overdueCount: 0,
          },
        }),
      ),
    );

    window.history.replaceState(null, "", "/verifications?status=REJECTED");
    renderView();

    expect(
      await screen.findByText("Belum ada pengajuan ditolak"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/melewati 2 hari kerja/)).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Lihat pengajuan menunggu" }),
    );

    await waitFor(() => expect(window.location.search).toBe(""));
  });

  it("menampilkan galat muat dan tombol coba lagi", async () => {
    server.use(
      http.get(`${API}/admin/verifications`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL_ERROR",
              message: "Gagal memuat antrean dari server.",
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
      screen.getByText("Gagal memuat antrean dari server."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Coba lagi/ }),
    ).toBeInTheDocument();
  });

  it("membagi halaman dan memuat halaman berikutnya", async () => {
    const user = userEvent.setup();

    clearMockAdminVerifications();
    for (let index = 0; index < 21; index += 1) {
      const id = `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
      const base = createMockAdminVerification({
        id,
        createdAt: `2026-11-${String(index + 1).padStart(2, "0")}T02:00:00.000Z`,
      });

      seedMockAdminVerification({
        ...base,
        organization: {
          ...base.organization,
          name: `Organisasi ${index + 1}`,
        },
      });
    }

    renderView();

    expect(await screen.findByText("Halaman 1 dari 2")).toBeInTheDocument();
    expect(
      (await screen.findAllByText("Organisasi 1")).length,
    ).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole("button", { name: /Berikutnya/ }));

    expect(
      (await screen.findAllByText("Organisasi 21")).length,
    ).toBeGreaterThanOrEqual(1);
    await waitFor(() => expect(window.location.search).toBe("?page=2"));
  });
});
