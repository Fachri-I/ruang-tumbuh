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
import {
  resetMockEventDetails,
  resetMockRegistrations,
  resetMockStudentProfile,
  seedMockStudentProfile,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { ProfileView } from "./profile-view";

const API = "*/api/v1";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
}));

function renderView() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<ProfileView />, { wrapper: Wrapper });
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  server.resetHandlers();
  resetMockRegistrations();
  resetMockEventDetails();
  resetMockStudentProfile();
});

afterAll(() => {
  server.close();
});

describe("ProfileView (P-10)", () => {
  it("menampilkan data diri, kartu keamanan, dan email hanya baca", async () => {
    renderView();

    // Profil heading (only in desktop layout, hidden lg:block)
    const profilHeading = await screen.findByRole("heading", { name: "Profil", level: 1 });
    expect(profilHeading).toBeInTheDocument();

    // Form fields (only in desktop layout since mobile uses different inputs)
    expect(await screen.findByLabelText("Nama Lengkap")).toHaveValue(
      "Nabila Rahma",
    );
    expect(screen.getByLabelText("NIM (opsional)")).toHaveValue("2206012345");

    // Email is readonly - check the displayed value directly (not a form control)
    // There are two (desktop + mobile), check first one exists
    const emailDisplays = screen.getAllByText("nabila.r@gmail.com");
    expect(emailDisplays.length).toBeGreaterThan(0);
    expect(emailDisplays[0]).toBeInTheDocument();

    // Terverifikasi badge appears in both desktop and mobile
    const terverifikasiDisplays = screen.getAllByText("Terverifikasi");
    expect(terverifikasiDisplays.length).toBeGreaterThan(0);
    expect(terverifikasiDisplays[0]).toBeInTheDocument();

    // Headings appear in both desktop and mobile - use getAllByRole
    const ubahKataSandiHeadings = screen.getAllByRole("heading", { name: "Ubah kata sandi" });
    expect(ubahKataSandiHeadings.length).toBeGreaterThan(0);
    expect(ubahKataSandiHeadings[0]).toBeInTheDocument();

    const keluarHeadings = screen.getAllByRole("heading", { name: "Keluar", level: 2 });
    expect(keluarHeadings.length).toBeGreaterThan(0);
    expect(keluarHeadings[0]).toBeInTheDocument();

    expect(
      screen.queryByText("Verifikasi email Anda dulu"),
    ).not.toBeInTheDocument();
  });

  it("menampilkan banner dan lencana saat email belum terverifikasi", async () => {
    seedMockStudentProfile({ emailVerifiedAt: null });
    renderView();

    expect(
      await screen.findByRole("button", { name: "Verifikasi email" }),
    ).toBeInTheDocument();
    // Use more specific selector for "Belum terverifikasi" badge in the security card
    const belumTerverifikasiElements = screen.getAllByText("Belum terverifikasi");
    expect(belumTerverifikasiElements.length).toBeGreaterThan(0);
    // Check that at least one has the security card styling (bg-[#F8FAFC] border border-[#E2E8F0])
    const securityCardBadge = Array.from(belumTerverifikasiElements).find(el =>
      el.closest('[class*="bg-[#F8FAFC]"]')?.className.includes("border-[#E2E8F0]")
    );
    expect(securityCardBadge).toBeInTheDocument();
  });

  it("menampilkan galat A-13 dengan tombol coba lagi", async () => {
    server.use(
      http.get(`${API}/student/profile`, () =>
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
