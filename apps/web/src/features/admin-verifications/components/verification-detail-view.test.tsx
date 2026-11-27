// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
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
import {
  MOCK_ADMIN_PURGED_VERIFICATION_ID,
  MOCK_ADMIN_VERIFICATION_ID,
} from "@/mocks/fixtures";
import { server } from "@/mocks/server";
import { VerificationDetailView } from "./verification-detail-view";

const API = "*/api/v1";
const APPROVED_ID = "88888888-8888-4888-8888-888888888887";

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

function renderView(verificationId: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(<VerificationDetailView verificationId={verificationId} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("VerificationDetailView (P-16)", () => {
  it("menampilkan identitas, berkas, riwayat, dan kartu keputusan", async () => {
    renderView(MOCK_ADMIN_VERIFICATION_ID);

    expect(
      await screen.findByRole("heading", {
        name: "Review: HIMA Informatika",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Identitas organisasi")).toBeInTheDocument();
    expect(screen.getByText("himatif@univ.ac.id")).toBeInTheDocument();
    expect(screen.getByText("univ.ac.id")).toBeInTheDocument();
    expect(screen.getByText(/Tervalidasi otomatis/)).toBeInTheDocument();
    expect(screen.getByText("3 lampiran dokumen")).toBeInTheDocument();
    expect(screen.getByText("Riwayat pengajuan")).toBeInTheDocument();
    expect(screen.getByText("Pengajuan saat ini")).toBeInTheDocument();
    expect(
      screen.getByText("Mohon lampirkan surat pengantar pembina terbaru."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Keputusan" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Setujui" })).toBeDisabled();
  });

  it("mengaktifkan Setujui setelah semua berkas ditandai valid", async () => {
    const user = userEvent.setup();
    renderView(MOCK_ADMIN_VERIFICATION_ID);

    await screen.findByRole("heading", { name: "Review: HIMA Informatika" });

    const validButtons = screen.getAllByRole("button", {
      name: /Tandai valid/,
    });

    expect(validButtons).toHaveLength(3);

    for (const button of validButtons) {
      await user.click(button);
    }

    expect(screen.getByRole("button", { name: "Setujui" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Setujui" }));

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Setujui pengajuan?" }),
    ).toBeInTheDocument();
  });

  it("tidak dapat menyetujui saat ada berkas yang sudah dihapus", async () => {
    renderView(MOCK_ADMIN_PURGED_VERIFICATION_ID);

    expect(
      await screen.findByRole("heading", {
        name: "Review: Komunitas Fotografi Kampus",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Berkas dihapus")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tandai valid Surat Mandat.pdf" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Setujui" })).toBeDisabled();
  });

  it("hanya dapat dilihat setelah diputuskan", async () => {
    renderView(APPROVED_ID);

    expect(
      await screen.findByText("Pengajuan sudah diputuskan"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Kembali ke antrean/ }),
    ).toHaveAttribute("href", "/verifications");
    expect(
      screen
        .getAllByRole("button", { name: /Tandai valid/ })
        .every((button) => button.hasAttribute("disabled")),
    ).toBe(true);
    expect(screen.getAllByText("Terverifikasi").length).toBeGreaterThanOrEqual(
      1,
    );
    expect(screen.queryByRole("button", { name: "Setujui" })).toBeNull();
  });

  it("menampilkan keadaan tidak ditemukan", async () => {
    renderView("00000000-0000-4000-8000-000000000000");

    expect(
      await screen.findByText("Pengajuan tidak ditemukan"),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Kembali ke antrean" }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("menampilkan galat muat dan tombol coba lagi", async () => {
    server.use(
      http.get(`${API}/admin/verifications/:verificationId`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL_ERROR",
              message: "Gagal memuat pengajuan dari server.",
              requestId: "req-500",
            },
          },
          { status: 500 },
        ),
      ),
    );

    renderView(MOCK_ADMIN_VERIFICATION_ID);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(
      screen.getByText("Gagal memuat pengajuan dari server."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Coba lagi/ }),
    ).toBeInTheDocument();
  });
});
