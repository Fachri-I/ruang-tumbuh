// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OrganizerSignupForm } from "./organizer-signup-form";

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

  return render(<OrganizerSignupForm />, { wrapper: Wrapper });
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function fillForm(user: ReturnType<typeof userEvent.setup>, email = "bem@kampus.ac.id") {
  await user.type(
    screen.getByLabelText("Nama Penyelenggara/Organisasi"),
    "BEM Fakultas Teknik",
  );
  await user.type(screen.getByLabelText("Email Instansi"), email);
  await user.type(screen.getByLabelText("Kata Sandi"), "Tumbuh#2026");
  await user.type(
    screen.getByLabelText("Konfirmasi Kata Sandi"),
    "Tumbuh#2026",
  );
}

describe("OrganizerSignupForm", () => {
  beforeEach(() => {
    push.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("menampilkan single step tanpa upload berkas legal", () => {
    renderForm();

    expect(
      screen.getByText("Gunakan email resmi instansi atau organisasi, bukan email pribadi seperti Gmail atau Yahoo. Contoh valid: kegiatan@kampus.ac.id."),
    ).toBeInTheDocument();
    // Should NOT have step indicator texts (removed in single step)
    expect(screen.queryByText("Langkah 1 dari 1")).not.toBeInTheDocument();
    expect(screen.queryByText("Data Organisasi")).not.toBeInTheDocument();
    // Should NOT have step 2 elements (legal docs upload)
    expect(screen.queryByText("Berkas Pendukung")).not.toBeInTheDocument();
    expect(screen.queryByText("Verifikasi Identitas Organisasi")).not.toBeInTheDocument();
    expect(screen.queryByText("Unggah Berkas Legalitas")).not.toBeInTheDocument();
    // Should have info note about verification in dashboard
    expect(screen.getByText(/setelah mendaftar/i)).toBeInTheDocument();
    expect(screen.getByText("Verifikasi")).toBeInTheDocument();
  });

  it("menolak domain email publik sebelum mengirim request", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await fillForm(user, "organisasi@gmail.com");
    await user.click(screen.getByRole("button", { name: /Daftar & Verifikasi Email/i }));

    expect(
      await screen.findByText(
        "Email penyelenggara tidak boleh memakai domain email publik. Gunakan email institusi.",
      ),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mengirim A-02 lalu menuju P-05 (verify-email)", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(201, {
        data: {
          email: "bem@kampus.ac.id",
          accountType: "ORGANIZER",
          emailVerificationSent: true,
        },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: /Daftar & Verifikasi Email/i }));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const callArgs = fetchMock.mock.calls[0];
    const body = JSON.parse(callArgs?.[1]?.body as string);
    expect(body.name).toBe("BEM Fakultas Teknik");
    expect(body.email).toBe("bem@kampus.ac.id");
    expect(body.password).toBe("Tumbuh#2026");
    expect(body.passwordConfirm).not.toBeDefined(); // not sent to API

    // Should redirect to verify-email
    expect(push).toHaveBeenCalledWith("/verify-email?email=bem%40kampus.ac.id");
  });

  it("menampilkan error jika konfirmasi kata sandi tidak cocok", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await user.type(
      screen.getByLabelText("Nama Penyelenggara/Organisasi"),
      "BEM Fakultas Teknik",
    );
    await user.type(screen.getByLabelText("Email Instansi"), "bem@kampus.ac.id");
    await user.type(screen.getByLabelText("Kata Sandi"), "Tumbuh#2026");
    await user.type(
      screen.getByLabelText("Konfirmasi Kata Sandi"),
      "Salah#2026",
    );
    await user.click(screen.getByRole("button", { name: /Daftar & Verifikasi Email/i }));

    expect(
      await screen.findByText("Konfirmasi kata sandi tidak cocok"),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("menampilkan error jika kata sandi kurang dari 8 karakter", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await user.type(
      screen.getByLabelText("Nama Penyelenggara/Organisasi"),
      "BEM Fakultas Teknik",
    );
    await user.type(screen.getByLabelText("Email Instansi"), "bem@kampus.ac.id");
    await user.type(screen.getByLabelText("Kata Sandi"), "Short1");
    await user.type(
      screen.getByLabelText("Konfirmasi Kata Sandi"),
      "Short1",
    );
    await user.click(screen.getByRole("button", { name: /Daftar & Verifikasi Email/i }));

    // Zod error message from PasswordSchema: "Kata sandi minimal 8 karakter" (no period)
    expect(
      await screen.findByText("Kata sandi minimal 8 karakter"),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});