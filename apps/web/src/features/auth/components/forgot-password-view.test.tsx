// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ForgotPasswordView } from "./forgot-password-view";

function renderView() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<ForgotPasswordView />, { wrapper: Wrapper });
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

describe("ForgotPasswordView", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("menampilkan satu input email dan tombol kirim", () => {
    renderView();

    expect(
      screen.getByRole("heading", { name: "Atur kata sandi baru" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim tautan" }),
    ).toBeInTheDocument();
  });

  it("menolak format email tidak valid tanpa memanggil A-08", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);
    renderView();

    await user.type(screen.getByLabelText("Email"), "bukan-email");
    await user.click(screen.getByRole("button", { name: "Kirim tautan" }));

    expect(
      await screen.findByText("Format email tidak valid"),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("menampilkan pesan seragam dan hitung mundur setelah A-08", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(202, {
        data: {
          message:
            "Jika alamat itu terdaftar, kami telah mengirim tautan pengaturan ulang.",
        },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderView();

    await user.type(screen.getByLabelText("Email"), "nabila@example.com");
    await user.click(screen.getByRole("button", { name: "Kirim tautan" }));

    expect(
      await screen.findByText(
        "Jika alamat itu terdaftar, kami telah mengirim tautan pengaturan ulang.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim ulang dalam 01:00" }),
    ).toBeDisabled();

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(url).toBe("http://localhost:3000/api/v1/auth/forgot-password");
    expect(JSON.parse(String(init.body))).toEqual({
      email: "nabila@example.com",
    });
  });

  it("memakai Retry-After saat A-08 dibatasi", async () => {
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
        { "Retry-After": "3600" },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderView();

    await user.type(screen.getByLabelText("Email"), "nabila@example.com");
    await user.click(screen.getByRole("button", { name: "Kirim tautan" }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Kirim tautan dalam 60:00" }),
      ).toBeDisabled(),
    );
    expect(
      screen.getByText(
        "Terlalu banyak permintaan. Coba lagi setelah hitung mundur selesai.",
      ),
    ).toBeInTheDocument();
  });
});
