// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { qk } from "@/lib/api/query-keys";
import {
  MOCK_PASSWORD,
  ORGANIZER_ACCOUNT,
  PENDING_ORGANIZER_ACCOUNT,
  STUDENT_ACCOUNT,
} from "@/mocks/fixtures";
import { LoginForm } from "./login-form";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/",
}));

function renderForm(next?: string | null) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  const view = render(<LoginForm next={next} />, { wrapper: Wrapper });

  return { client, ...view };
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

async function submit(
  user: ReturnType<typeof userEvent.setup>,
  email: string,
  password = MOCK_PASSWORD,
) {
  await user.type(screen.getByLabelText("Email atau NIM"), email);
  await user.type(screen.getByLabelText("Kata Sandi"), password);
  await user.click(screen.getByRole("button", { name: /Masuk/i }));
}

describe("LoginForm", () => {
  beforeEach(() => {
    replace.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("merender field A-05 (design-stitch)", () => {
    renderForm();

    expect(screen.getByLabelText("Email atau NIM")).toBeInTheDocument();
    expect(screen.getByLabelText("Kata Sandi")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Masuk/i })).toBeInTheDocument();
    expect(screen.getByLabelText("Ingat saya")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lupa kata sandi?" })).toBeInTheDocument();
    // Demo account chips
    expect(screen.getByRole("button", { name: "Mahasiswa" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Penyelenggara" })).toBeInTheDocument();
  });

  it("menampilkan pesan generik saat kredensial salah", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(401, {
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Email atau kata sandi salah",
          requestId: "req-1",
        },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await submit(user, "nabila.r@gmail.com", "Salah#2026");

    expect(
      await screen.findByText("Email atau kata sandi salah"),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("memakai menit dari Retry-After saat percobaan dibatasi", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        429,
        {
          error: {
            code: "RATE_LIMITED",
            message: "Terlalu banyak percobaan masuk.",
            requestId: "req-1",
          },
        },
        { "Retry-After": "600" },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await submit(user, "nabila.r@gmail.com");

    expect(
      await screen.findByText(
        "Terlalu banyak percobaan masuk. Coba lagi dalam 10 menit.",
      ),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("mahasiswa diarahkan ke homePath dan cache sesi terisi", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(200, { data: { account: STUDENT_ACCOUNT } }),
      );

    vi.stubGlobal("fetch", fetchMock);
    const { client } = renderForm();

    await submit(user, STUDENT_ACCOUNT.email);

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/student/registrations"),
    );
    expect(client.getQueryData(qk.session())).toEqual(STUDENT_ACCOUNT);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(url).toBe("http://localhost:4000/api/v1/auth/login");
    expect(JSON.parse(String(init.body))).toEqual({
      email: STUDENT_ACCOUNT.email,
      password: MOCK_PASSWORD,
    });
  });

  it("penyelenggara belum terverifikasi diarahkan ke P-11", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(200, { data: { account: PENDING_ORGANIZER_ACCOUNT } }),
      );

    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await submit(user, PENDING_ORGANIZER_ACCOUNT.email);

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/organizer/verification"),
    );
  });

  it("memakai next yang aman", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(200, { data: { account: ORGANIZER_ACCOUNT } }),
      );

    vi.stubGlobal("fetch", fetchMock);
    renderForm("/events/abc");

    await submit(user, ORGANIZER_ACCOUNT.email);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/events/abc"));
  });

  it("mengabaikan next berbahaya dan memakai homePath", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(200, { data: { account: ORGANIZER_ACCOUNT } }),
      );

    vi.stubGlobal("fetch", fetchMock);
    renderForm("//evil.example.com");

    await submit(user, ORGANIZER_ACCOUNT.email);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/organizer"));
  });
});