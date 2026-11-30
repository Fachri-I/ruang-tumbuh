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
import { resetMockOrganizerProfile } from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { OrganizerProfileView } from "./organizer-profile-view";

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

  return render(<OrganizerProfileView />, { wrapper: Wrapper });
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  server.resetHandlers();
  resetMockOrganizerProfile();
});
afterAll(() => server.close());

describe("OrganizerProfileView (P-20)", () => {
  it("menampilkan identitas organisasi, ubah kata sandi, dan keluar", async () => {
    renderView();

    expect(
      await screen.findByRole("heading", {
        name: "Profil Penyelenggara",
        level: 1,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Identitas organisasi" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("HMJ Ekonomi Syariah UIN Walisongo"),
    ).toBeInTheDocument();
    expect(screen.getByText("Terverifikasi")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Ubah kata sandi" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Kata sandi lama")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Keluar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Keluar" })).toBeInTheDocument();
  });

  it("menampilkan galat muat profil dengan tombol coba lagi", async () => {
    server.use(
      http.get(`${API}/organizer/profile`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL",
              message: "Gagal memuat profil dari server.",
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
      screen.getByText("Gagal memuat profil dari server."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Coba lagi/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Identitas organisasi" }),
    ).toBeNull();
  });
});
