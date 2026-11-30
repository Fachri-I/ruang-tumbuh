// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SignupView } from "./signup-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
}));

function renderView() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <SignupView />
    </QueryClientProvider>,
  );
}

describe("SignupView", () => {
  it("menampilkan layout split design-stitch: panel kiri + form kanan dengan role selector", () => {
    renderView();

    // Left panel elements (hidden on mobile, visible on desktop)
    expect(screen.getByText("RuangTumbuh")).toBeInTheDocument(); // Logo
    expect(screen.getByText("Ruang Bertumbuh Mahasiswa")).toBeInTheDocument(); // Eyebrow
    expect(screen.getByText("Satu Ruang,Banyak Peluang")).toBeInTheDocument(); // Hero title
    expect(screen.getByText("Temukan kegiatan terbaik, bangun pengalaman, dan siapkan karirmu bersama RuangTumbuh.")).toBeInTheDocument(); // Hero description

    // Right panel form elements
    expect(screen.getByText("Bergabung dengan RuangTumbuh")).toBeInTheDocument(); // Eyebrow
    expect(screen.getByRole("heading", { name: "Buat Akun Anda" })).toBeInTheDocument(); // Title
    expect(screen.getByText("Lengkapi data berikut untuk mulai menjelajah.")).toBeInTheDocument(); // Subtitle

    // Role selector
    expect(screen.getByRole("radio", { name: /Saya Mahasiswa/i })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Saya Penyelenggara/i })).toBeInTheDocument();

    // Student form fields (default active) - use getAllByLabelText since both forms in DOM
    expect(screen.getAllByLabelText("Nama Lengkap")).toHaveLength(1);
    expect(screen.getAllByLabelText("Email Kampus")).toHaveLength(1);
    expect(screen.getAllByLabelText("Asal Kampus")).toHaveLength(1);
    expect(screen.getAllByLabelText("Fakultas")).toHaveLength(1);
    expect(screen.getAllByLabelText("Program Studi")).toHaveLength(1);
    expect(screen.getAllByLabelText("Kata Sandi")).toHaveLength(2); // Both student and organizer have this
    expect(screen.getAllByLabelText("Konfirmasi Kata Sandi")).toHaveLength(2); // Both have this
    expect(screen.getByRole("button", { name: /Daftar/i })).toBeInTheDocument();

    // Footer login link
    expect(screen.getByRole("link", { name: "Masuk di sini" })).toHaveAttribute("href", "/login");
  });

  it("berpindah ke panel penyelenggara saat role diklik", async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("radio", { name: /Saya Penyelenggara/i }));

    // Organizer form fields (step 1) - now visible
    // Use getAllByLabelText and check organizer-specific fields
    expect(screen.getAllByLabelText("Nama Penyelenggara/Organisasi")).toHaveLength(1);
    expect(screen.getAllByLabelText("Jenis Penyelenggara")).toHaveLength(1);
    expect(screen.getAllByLabelText("Email Instansi")).toHaveLength(1);
    expect(screen.getAllByLabelText("Nomor Kontak")).toHaveLength(1);
    expect(screen.getAllByLabelText("Kampus Sasaran (opsional)")).toHaveLength(1);
    // Kata Sandi and Konfirmasi Kata Sandi exist in both forms
    expect(screen.getAllByLabelText("Kata Sandi")).toHaveLength(2);
    expect(screen.getAllByLabelText("Konfirmasi Kata Sandi")).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Selanjutnya/i })).toBeInTheDocument();
  });

  it("mempertahankan isian saat berpindah role", async () => {
    const user = userEvent.setup();
    renderView();

    await user.type(screen.getByLabelText("Nama Lengkap"), "Nabila Rahma");
    await user.click(screen.getByRole("radio", { name: /Saya Penyelenggara/i }));
    await user.click(screen.getByRole("radio", { name: /Saya Mahasiswa/i }));

    expect(screen.getByLabelText("Nama Lengkap")).toHaveValue("Nabila Rahma");
  });
});