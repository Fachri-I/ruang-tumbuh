// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ResetPasswordView } from "./reset-password-view";

const nav = vi.hoisted(() => ({ push: vi.fn(), search: "" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => "/",
}));

const TOKEN = "r".repeat(43);

function renderView() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<ResetPasswordView />, { wrapper: Wrapper });
}

function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  password: string,
  confirm = password,
) {
  await user.type(screen.getByLabelText("Kata sandi baru"), password);
  await user.type(screen.getByLabelText("Konfirmasi kata sandi"), confirm);
  await user.click(screen.getByRole("button", { name: "Simpan kata sandi" }));
}

describe("ResetPasswordView", () => {
  beforeEach(() => {
    nav.push.mockClear();
    nav.search = `?token=${TOKEN}`;
    window.history.replaceState(null, "", `/reset-password?token=${TOKEN}`);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("menampilkan state tautan tidak valid tanpa token", () => {
    nav.search = "";
    renderView();

    expect(
      screen.getByRole("heading", { name: "Tautan tidak valid" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Minta tautan baru" }),
    ).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByLabelText("Kata sandi baru")).not.toBeInTheDocument();
  });

  it("membuang token dari URL dan menampilkan kriteria kata sandi", () => {
    renderView();

    expect(
      screen.getByRole("heading", { name: "Atur kata sandi baru" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Kata sandi baru")).toBeInTheDocument();
    expect(screen.getByLabelText("Konfirmasi kata sandi")).toBeInTheDocument();
    expect(window.location.search).not.toContain("token");
  });

  it("menampilkan konfirmasi tidak cocok tanpa memanggil A-09", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);
    renderView();

    await fillForm(user, "Baru#2026", "Baru#2027");

    expect(
      await screen.findByText("Konfirmasi kata sandi tidak cocok"),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mengirim A-09 tanpa konfirmasi lalu menyebut sesi lain diakhiri", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { data: { reset: true } }));

    vi.stubGlobal("fetch", fetchMock);
    renderView();

    await fillForm(user, "Baru#2026");

    expect(
      await screen.findByText(
        "Kata sandi berhasil diubah. Semua sesi lain telah diakhiri. Silakan masuk dengan kata sandi baru.",
      ),
    ).toBeInTheDocument();

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(url).toBe("http://localhost:4000/api/v1/auth/reset-password");
    expect(JSON.parse(String(init.body))).toEqual({
      token: TOKEN,
      newPassword: "Baru#2026",
    });

    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(nav.push).toHaveBeenCalledWith("/login");
  });

  it("menampilkan tautan tidak valid saat A-09 menolak token", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(400, {
        error: {
          code: "TOKEN_INVALID_OR_EXPIRED",
          message:
            "Tautan pengaturan ulang kata sandi tidak valid atau sudah kedaluwarsa.",
          requestId: "req-1",
        },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderView();

    await fillForm(user, "Baru#2026");

    expect(
      await screen.findByRole("heading", { name: "Tautan tidak valid" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Tautan pengaturan ulang kata sandi tidak valid atau sudah kedaluwarsa.",
      ),
    ).toBeInTheDocument();
  });

  it("memetakan 422 PASSWORD_POLICY ke field kata sandi baru", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(422, {
        error: {
          code: "VALIDATION_FAILED",
          message: "Validasi data permintaan gagal",
          details: [
            {
              field: "newPassword",
              code: "PASSWORD_POLICY",
              message:
                "Kata sandi baru tidak boleh sama dengan kata sandi lama.",
            },
          ],
          requestId: "req-1",
        },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderView();

    await fillForm(user, "Baru#2026");

    expect(
      await screen.findByText(
        "Kata sandi baru tidak boleh sama dengan kata sandi lama.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Kata sandi baru")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("memakai pesan batas laju saat A-09 dibatasi", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        429,
        {
          error: {
            code: "RATE_LIMITED",
            message: "Terlalu banyak permintaan.",
            requestId: "req-1",
          },
        },
        { "Retry-After": "600" },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderView();

    await fillForm(user, "Baru#2026");

    await waitFor(() =>
      expect(
        screen.getByText(
          "Terlalu banyak permintaan. Coba lagi beberapa saat lagi.",
        ),
      ).toBeInTheDocument(),
    );
  });
});
