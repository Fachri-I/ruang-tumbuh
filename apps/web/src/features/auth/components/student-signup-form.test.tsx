// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StudentSignupForm } from "./student-signup-form";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/",
}));

function renderForm() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<StudentSignupForm />, { wrapper: Wrapper });
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Nama Lengkap"), "Nabila Rahma");
  await user.type(screen.getByLabelText("Email Kampus"), "nabila@example.com");
  await user.selectOptions(
    screen.getByLabelText("Asal Kampus"),
    "Universitas Islam Negeri Walisongo",
  );
  await user.type(screen.getByLabelText("Fakultas"), "Fakultas Teknik");
  await user.type(screen.getByLabelText("Program Studi"), "Informatika");
  await user.type(screen.getByLabelText("Kata Sandi"), "Tumbuh#2026");
  await user.type(
    screen.getByLabelText("Konfirmasi Kata Sandi"),
    "Tumbuh#2026",
  );
}

describe("StudentSignupForm", () => {
  beforeEach(() => {
    push.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("merender seluruh field design-stitch dan tautan login", () => {
    renderForm();

    expect(screen.getByLabelText("Nama Lengkap")).toBeInTheDocument();
    expect(screen.getByLabelText("Email Kampus")).toBeInTheDocument();
    expect(screen.getByLabelText("Asal Kampus")).toBeInTheDocument();
    expect(screen.getByLabelText("Fakultas")).toBeInTheDocument();
    expect(screen.getByLabelText("Program Studi")).toBeInTheDocument();
    expect(screen.getByLabelText("Kata Sandi")).toBeInTheDocument();
    expect(screen.getByLabelText("Konfirmasi Kata Sandi")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Daftar/i })).toBeInTheDocument();
  });

  it("menampilkan galat saat konfirmasi kata sandi tidak cocok", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await fillValidForm(user);
    await user.clear(screen.getByLabelText("Konfirmasi Kata Sandi"));
    await user.type(screen.getByLabelText("Konfirmasi Kata Sandi"), "Tumbuh#2027");
    await user.click(screen.getByRole("button", { name: /Daftar/i }));

    expect(
      await screen.findByText("Konfirmasi kata sandi tidak cocok"),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("mengirim A-01 lalu menuju P-05", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(201, {
        data: {
          email: "nabila@example.com",
          accountType: "STUDENT",
          emailVerificationSent: true,
        },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: /Daftar/i }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        "/verify-email?email=nabila%40example.com",
      ),
    );

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(url).toBe("http://localhost:4000/api/v1/auth/signup/student");
    expect(init.method).toBe("POST");
    // API expects: fullName, email, nim (null), password
    const body = JSON.parse(String(init.body));
    expect(body.fullName).toBe("Nabila Rahma");
    expect(body.email).toBe("nabila@example.com");
    expect(body.password).toBe("Tumbuh#2026");
    expect(body.nim).toBeNull(); // NIM not in design-stitch, sent as null
  });

  it("memetakan 409 EMAIL_TAKEN ke field email", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(409, {
        error: {
          code: "EMAIL_TAKEN",
          message: "Email sudah terdaftar.",
          details: [{ field: "email", message: "Email sudah terdaftar." }],
          requestId: "req-1",
        },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: /Daftar/i }));

    expect(
      await screen.findByText("Email sudah terdaftar"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email Kampus")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(push).not.toHaveBeenCalled();
  });
});