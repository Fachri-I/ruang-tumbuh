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

    expect(
      await screen.findByRole("heading", { name: "Profil", level: 1 }),
    ).toBeInTheDocument();
    expect(await screen.findByLabelText("Nama lengkap")).toHaveValue(
      "Nabila Rahma",
    );
    expect(screen.getByLabelText("NIM (opsional)")).toHaveValue("2206012345");

    const email = screen.getByLabelText("Email");

    expect(email).toHaveValue("nabila.r@gmail.com");
    expect(email).toHaveAttribute("readonly");
    expect(screen.getByText("Terverifikasi")).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Ubah kata sandi" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Keluar", level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Verifikasi email Anda dulu"),
    ).not.toBeInTheDocument();
  });

  it("menampilkan banner dan lencana saat email belum terverifikasi", async () => {
    seedMockStudentProfile({ emailVerifiedAt: null });
    renderView();

    expect(
      await screen.findByText("Verifikasi email Anda dulu"),
    ).toBeInTheDocument();
    expect(screen.getByText("Belum terverifikasi")).toBeInTheDocument();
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
