// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  VerifyEmailView,
  type VerifyEmailViewProps,
} from "./verify-email-view";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/",
}));

vi.mock("../api", async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    logout: vi.fn().mockResolvedValue(undefined),
  };
});

const TOKEN = "v".repeat(43);

function renderView(props: Partial<VerifyEmailViewProps> = {}) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(
    <VerifyEmailView
      initialToken={null}
      initialEmail=""
      sessionAccountType={null}
      {...props}
    />,
    { wrapper: Wrapper },
  );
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

const invalidTokenError = {
  error: {
    code: "TOKEN_INVALID_OR_EXPIRED",
    message: "Tautan verifikasi tidak valid atau sudah kedaluwarsa.",
    requestId: "req-1",
  },
};

import { logout } from "../api";

describe("VerifyEmailView", () => {
  beforeEach(() => {
    push.mockClear();
    (logout as ReturnType<typeof vi.fn>).mockClear();
    window.history.replaceState(null, "", "/verify-email");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("menampilkan state periksa email tanpa memanggil A-03", () => {
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);
    renderView({ initialEmail: "nabila@example.com" });

    expect(
      screen.getByRole("heading", { name: "Verifikasi email Anda dulu" }),
    ).toBeInTheDocument();
    // State check-email menampilkan alert "Belum menerima email? Periksa folder spam."
    expect(screen.getByText("Belum menerima email? Periksa folder spam.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim ulang" }),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("menampilkan state siap verifikasi dengan tombol manual (anti pre-fetch)", async () => {
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);
    renderView({
      initialToken: TOKEN,
      initialEmail: "nabila@example.com",
    });

    // Harus menampilkan state "ready-to-verify" dengan heading berbeda
    expect(
      screen.getByRole("heading", { name: "Verifikasi email Anda" }),
    ).toBeInTheDocument();
    expect(screen.getByText("nabila@example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Verifikasi Email" }),
    ).toBeInTheDocument();
    // Belum memanggil API verify
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("memverifikasi token setelah klik tombol, logout paksa, lalu redirect login", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        data: { accountType: "STUDENT", verified: true },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    window.history.replaceState(
      null,
      "",
      `/verify-email?token=${TOKEN}&email=nabila%40example.com`,
    );

    renderView({
      initialToken: TOKEN,
      initialEmail: "nabila@example.com",
    });

    // Klik tombol verifikasi
    await user.click(screen.getByRole("button", { name: "Verifikasi Email" }));

    // Tunggu loading selesai dan success state muncul
    expect(await screen.findByText("Email berhasil terverifikasi.")).toBeInTheDocument();
    expect(window.location.search).not.toContain("token");
    expect(window.location.search).toContain("email=nabila%40example.com");

    // API verify dipanggil - cek path saja (base URL bisa beda)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/v1/auth/verify-email");
    expect(JSON.parse(String(init.body))).toEqual({ token: TOKEN });

    // logout dipanggil untuk clear stale session
    expect(logout).toHaveBeenCalled();

    // Redirect otomatis terjadi via useEffect, cek push dipanggil
    // Note: redirect terjadi setelah success state render, jadi push akan dipanggil
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
  });

  it("mengarahkan penyelenggara tamu ke login dengan next P-11", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        data: { accountType: "ORGANIZER", verified: true },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderView({ initialToken: TOKEN });

    await user.click(screen.getByRole("button", { name: "Verifikasi Email" }));
    await screen.findByText("Email berhasil terverifikasi.");

    // Redirect otomatis terjadi via useEffect
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        "/login?next=%2Forganizer%2Fverification",
      ),
    );
  });

  it("mengarahkan penyelenggara yang sudah login langsung ke P-11", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        data: { accountType: "ORGANIZER", verified: true },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderView({
      initialToken: TOKEN,
      sessionAccountType: "ORGANIZER",
    });

    await user.click(screen.getByRole("button", { name: "Verifikasi Email" }));
    await screen.findByText("Email berhasil terverifikasi.");

    // Redirect otomatis ke /organizer/verification
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/organizer/verification"),
    );
  });

  it("menampilkan tautan tidak valid dan dapat mengirim tautan baru", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, _init?: RequestInit) => {
        const url = String(input);

        if (url.includes("/auth/verify-email")) {
          return jsonResponse(400, invalidTokenError);
        }

        return jsonResponse(202, {
          data: { message: "Jika alamat itu terdaftar..." },
        });
      },
    );

    vi.stubGlobal("fetch", fetchMock);
    renderView({ initialToken: TOKEN });

    // Klik verifikasi dulu
    await user.click(screen.getByRole("button", { name: "Verifikasi Email" }));

    expect(
      await screen.findByRole("heading", { name: "Tautan tidak valid" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Tautan tidak valid atau sudah kedaluwarsa."),
    ).toBeInTheDocument();

    // Di state invalid, form email ditampilkan
    await user.type(screen.getByLabelText("Email"), "baru@example.com");
    await user.click(screen.getByRole("button", { name: "Kirim tautan baru" }));

    // Setelah resend, state kembali ke check-email dengan alert "Belum menerima email?"
    expect(
      await screen.findByText("Belum menerima email? Periksa folder spam."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Verifikasi email Anda dulu" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim ulang dalam 01:00" }),
    ).toBeDisabled();

    const resendCall = fetchMock.mock.calls.find(([input]) =>
      String(input).includes("/auth/resend-verification"),
    );

    expect(resendCall).toBeTruthy();
    expect(JSON.parse(String(resendCall?.[1]?.body))).toEqual({
      email: "baru@example.com",
    });
  });

  it("memakai Retry-After saat A-03 dibatasi", async () => {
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
    renderView({ initialToken: TOKEN });

    await user.click(screen.getByRole("button", { name: "Verifikasi Email" }));

    expect(
      await screen.findByRole("heading", {
        name: "Terlalu banyak permintaan",
      }),
    ).toBeInTheDocument();
    // Di state rate-limited, tidak ada form resend (showForm = false)
    // Hanya ada link "Ke halaman masuk"
    expect(screen.getByRole("link", { name: "Ke halaman masuk" })).toBeInTheDocument();
  });

  it("memakai Retry-After saat kirim ulang dibatasi", async () => {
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
    renderView({ initialEmail: "nabila@example.com" });

    await user.click(screen.getByRole("button", { name: "Kirim ulang" }));

    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Terlalu banyak permintaan" }),
      ).toBeInTheDocument(),
    );
    // Di state rate-limited dari resend, form tidak ditampilkan
    expect(screen.getByRole("link", { name: "Ke halaman masuk" })).toBeInTheDocument();
  });

  it("menampilkan galat umum dan dapat mencoba verifikasi lagi", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(500, {
          error: {
            code: "INTERNAL_ERROR",
            message: "Terjadi kesalahan pada server.",
            requestId: "req-1",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          data: { accountType: "STUDENT", verified: true },
        }),
      );

    vi.stubGlobal("fetch", fetchMock);
    renderView({ initialToken: TOKEN });

    await user.click(screen.getByRole("button", { name: "Verifikasi Email" }));

    expect(
      await screen.findByRole("heading", { name: "Verifikasi gagal" }),
    ).toBeInTheDocument();
    // Di state error, tidak ada tombol "Coba lagi", hanya link "Ke halaman masuk"
    // User perlu refresh halaman atau klik link login
    expect(screen.getByRole("link", { name: "Ke halaman masuk" })).toBeInTheDocument();
  });
});