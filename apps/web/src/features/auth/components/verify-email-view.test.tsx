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

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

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

describe("VerifyEmailView", () => {
  beforeEach(() => {
    push.mockClear();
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
    expect(screen.getByText("nabila@example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim ulang" }),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("memverifikasi token, membuangnya dari URL, lalu menuju login", async () => {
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

    expect(await screen.findByText("Email terverifikasi.")).toBeInTheDocument();
    expect(window.location.search).not.toContain("token");
    expect(window.location.search).toContain("email=nabila%40example.com");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(url).toBe("http://localhost:3000/api/v1/auth/verify-email");
    expect(JSON.parse(String(init.body))).toEqual({ token: TOKEN });

    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(push).toHaveBeenCalledWith("/login");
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

    await screen.findByText("Email terverifikasi.");
    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(push).toHaveBeenCalledWith(
      "/login?next=%2Forganizer%2Fverification",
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

    await screen.findByText("Email terverifikasi.");
    await user.click(
      screen.getByRole("button", { name: "Lanjut unggah dokumen" }),
    );

    expect(push).toHaveBeenCalledWith("/organizer/verification");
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

    expect(
      await screen.findByRole("heading", { name: "Tautan tidak valid" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Tautan tidak valid atau sudah kedaluwarsa."),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Email"), "baru@example.com");
    await user.click(screen.getByRole("button", { name: "Kirim tautan baru" }));

    expect(
      await screen.findByText("Tautan baru terkirim."),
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

    expect(
      await screen.findByRole("heading", {
        name: "Terlalu banyak permintaan",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim ulang dalam 00:42" }),
    ).toBeDisabled();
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
    expect(
      screen.getByRole("button", { name: "Kirim ulang dalam 00:42" }),
    ).toBeDisabled();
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

    expect(
      await screen.findByRole("heading", { name: "Verifikasi gagal" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(await screen.findByText("Email terverifikasi.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
