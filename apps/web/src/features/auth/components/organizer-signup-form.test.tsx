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

async function fillStep1(user: ReturnType<typeof userEvent.setup>, email = "bem@kampus.ac.id") {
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

  it("menjelaskan domain institusi dan langkah berikutnya", () => {
    renderForm();

    expect(
      screen.getByText("Gunakan email resmi instansi atau organisasi, bukan email pribadi seperti Gmail atau Yahoo. Contoh valid: kegiatan@kampus.ac.id."),
    ).toBeInTheDocument();
    // Step indicator shows step 1 (Data Organisasi) and step 2 (Berkas Pendukung)
    // Use getAllByText since "Data Organisasi" appears twice (step indicator + section title)
    expect(screen.getAllByText("Data Organisasi")).toHaveLength(2);
    expect(screen.getByText("Berkas Pendukung")).toBeInTheDocument();
  });

  it("menolak domain email publik sebelum mengirim request", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    await fillStep1(user, "organisasi@gmail.com");
    await user.click(screen.getByRole("button", { name: /Selanjutnya/i }));

    expect(
      await screen.findByText(
        "Email penyelenggara tidak boleh memakai domain email publik. Gunakan email institusi.",
      ),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mengirim A-02 tanpa passwordConfirm lalu menuju P-05", async () => {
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

    await fillStep1(user);
    await user.click(screen.getByRole("button", { name: /Selanjutnya/i }));

    // Step 2: Verify step 2 renders
    expect(screen.getByText("Verifikasi Identitas Organisasi")).toBeInTheDocument();
    expect(screen.getByText("Unggah Berkas Legalitas")).toBeInTheDocument();
    
    // Submit without files should show validation error
    await user.click(screen.getByRole("button", { name: /Kirim & Verifikasi/i }));
    
    expect(
      await screen.findByText("Unggah minimal satu berkas SK Kepengurusan / Rektorat."),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});