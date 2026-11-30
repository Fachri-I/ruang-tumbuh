// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmailVerificationBanner } from "./email-verification-banner";

function renderBanner(email = "nabila@example.com") {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<EmailVerificationBanner email={email} />, {
    wrapper: Wrapper,
  });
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

describe("EmailVerificationBanner", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("menampilkan peringatan dan email tujuan", () => {
    renderBanner();

    expect(screen.getByText("Verifikasi email Anda dulu")).toBeInTheDocument();
    expect(screen.getByText("nabila@example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim ulang" }),
    ).toBeInTheDocument();
  });

  it("mengirim A-04 lalu memulai hitung mundur 60 detik", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(202, {
        data: { message: "Jika alamat itu terdaftar..." },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderBanner();

    await user.click(screen.getByRole("button", { name: "Kirim ulang" }));

    expect(
      await screen.findByText("Tautan baru dikirim. Periksa kotak masuk Anda."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim ulang dalam 01:00" }),
    ).toBeDisabled();

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(url).toBe("http://localhost:4000/api/v1/auth/resend-verification");
    expect(JSON.parse(String(init.body))).toEqual({
      email: "nabila@example.com",
    });
  });

  it("memakai Retry-After saat A-04 dibatasi", async () => {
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
        { "Retry-After": "42" },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderBanner();

    await user.click(screen.getByRole("button", { name: "Kirim ulang" }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Kirim ulang dalam 00:42" }),
      ).toBeDisabled(),
    );
    expect(
      screen.getByText("Terlalu banyak permintaan. Coba lagi nanti."),
    ).toBeInTheDocument();
  });
});
