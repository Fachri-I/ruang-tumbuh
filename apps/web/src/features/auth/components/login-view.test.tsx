// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { LoginView } from "./login-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

function renderView(reason?: string | null) {
  const client = new QueryClient();

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<LoginView reason={reason} />, { wrapper: Wrapper });
}

describe("LoginView", () => {
  it("menampilkan layout split design-stitch: panel kiri + form kanan", () => {
    renderView();

    // Left panel elements (hidden on mobile, visible on desktop)
    expect(screen.getByText("RuangTumbuh")).toBeInTheDocument(); // Logo
    expect(screen.getByText("Ruang Bertumbuh Mahasiswa")).toBeInTheDocument(); // Eyebrow
    expect(screen.getByText("Satu Ruang,Banyak Peluang")).toBeInTheDocument(); // Hero title
    expect(screen.getByText("Temukan kegiatan terbaik, bangun pengalaman, dan siapkan karirmu bersama RuangTumbuh.")).toBeInTheDocument(); // Hero description

    // Right panel form elements
    expect(screen.getByText("Selamat datang kembali")).toBeInTheDocument(); // Eyebrow
    expect(screen.getByRole("heading", { name: "Masuk ke RuangTumbuh" })).toBeInTheDocument(); // Title
    expect(screen.getByText("Lanjutkan perjalanan pengembangan dirimu.")).toBeInTheDocument(); // Subtitle

    // Form fields
    expect(screen.getByLabelText("Email atau NIM")).toBeInTheDocument();
    expect(screen.getByLabelText("Kata Sandi")).toBeInTheDocument();
    expect(screen.getByLabelText("Ingat saya")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lupa kata sandi?" })).toHaveAttribute("href", "/forgot-password");
    expect(screen.getByRole("button", { name: /Masuk/i })).toBeInTheDocument();

    // Demo account chips
    expect(screen.getByRole("button", { name: "Mahasiswa" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Penyelenggara" })).toBeInTheDocument();

    // Footer register link
    expect(screen.getByRole("link", { name: "Daftar di sini" })).toHaveAttribute("href", "/signup");
  });

  it("menampilkan pesan sesi berakhir saat reason sesuai", () => {
    renderView("session_expired");

    expect(
      screen.getByText("Sesi berakhir. Silakan masuk lagi."),
    ).toBeInTheDocument();
  });

  it("tidak menampilkan pesan sesi berakhir untuk reason lain", () => {
    renderView("other");

    expect(
      screen.queryByText("Sesi berakhir. Silakan masuk lagi."),
    ).not.toBeInTheDocument();
  });
});