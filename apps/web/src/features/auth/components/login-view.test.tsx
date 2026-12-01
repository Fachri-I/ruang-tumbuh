// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { LoginView } from "./login-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/",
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
  it("menampilkan layout split design-stitch: panel kiri + form kanan (desktop)", () => {
    renderView();

    // Left panel elements (hidden on mobile, visible on desktop)
    expect(screen.getAllByAltText("Ruang Tumbuh").length).toBeGreaterThanOrEqual(1); // Logo baru
    expect(screen.getByText("Ruang Bertumbuh Mahasiswa")).toBeInTheDocument(); // Eyebrow
    expect(screen.getByText("Satu Ruang,Banyak Peluang")).toBeInTheDocument(); // Hero title
    expect(screen.getByText("Temukan kegiatan terbaik, bangun pengalaman, dan siapkan karirmu bersama RuangTumbuh.")).toBeInTheDocument(); // Hero description

    // Right panel form elements - use getAllBy since both desktop and mobile render
    expect(screen.getAllByText("Selamat datang kembali")).toHaveLength(1); // Only in desktop
    expect(screen.getByRole("heading", { name: "Masuk ke RuangTumbuh" })).toBeInTheDocument(); // Title
    expect(screen.getByText("Lanjutkan perjalanan pengembangan dirimu.")).toBeInTheDocument(); // Subtitle

    // Form fields - both desktop and mobile render forms (but labels may have duplicate IDs)
    // Desktop: "Email atau NIM", Mobile: "Email Kampus / Akun"
    expect(screen.getAllByText("Email atau NIM")).toHaveLength(1);
    expect(screen.getAllByText("Email Kampus / Akun")).toHaveLength(1);
    expect(screen.getAllByText("Kata Sandi")).toHaveLength(2);
    expect(screen.getAllByText("Ingat saya")).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: "Lupa kata sandi?" })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /Masuk/i })).toHaveLength(2);

    // Demo account chips - only in desktop (variant="desktop")
    expect(screen.getByRole("button", { name: "Mahasiswa" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Penyelenggara" })).toBeInTheDocument();

    // Footer register link - both desktop and mobile
    expect(screen.getAllByRole("link", { name: "Daftar di sini" })).toHaveLength(1); // Only desktop has this text
    expect(screen.getAllByRole("link", { name: "Daftar" })).toHaveLength(1); // Only mobile has this text
  });

  it("menampilkan tampilan mobile: header tetap + card login bersih", () => {
    renderView();

    // Fixed header with logo (inside header element)
    const header = screen.getByRole("banner");
    expect(within(header).getByAltText("Ruang Tumbuh")).toBeInTheDocument();
    // Help link with "Bantuan" text instead of person icon
    expect(within(header).getByText("Bantuan")).toBeInTheDocument();
    expect(within(header).getByRole("link", { name: "Bantuan" })).toHaveAttribute("href", "/bantuan");

    // Mobile login card - clean minimal design (inside the inner main, not the outer main)
    // There are two main elements: outer (role=main) and inner (mobile section)
    const mains = screen.getAllByRole("main");
    expect(mains).toHaveLength(2);
    const mobileMain = mains[1] as HTMLElement; // Second main is the mobile section
    expect(within(mobileMain).getByRole("heading", { name: "Masuk ke Akun Anda" })).toBeInTheDocument(); // Card title
    // Subtitle
    expect(within(mobileMain).getByText("Akses ribuan kegiatan kampus, seminar, workshop, dan kepanitiaan terverifikasi.")).toBeInTheDocument();
    // Form labels - mobile variant uses "Email Kampus / Akun"
    expect(within(mobileMain).getByText("Email Kampus / Akun")).toBeInTheDocument();
    expect(within(mobileMain).getByText("Kata Sandi")).toBeInTheDocument();
    expect(within(mobileMain).getByText("Ingat saya")).toBeInTheDocument();
    expect(within(mobileMain).getByRole("link", { name: "Lupa kata sandi?" })).toHaveAttribute("href", "/forgot-password");
    expect(within(mobileMain).getByRole("button", { name: /Masuk/i })).toBeInTheDocument();

    // Footer register link
    expect(within(mobileMain).getByRole("link", { name: "Daftar" })).toHaveAttribute("href", "/signup");

    // Desktop left panel + mobile header masing-masing memiliki logo
    const logos = screen.getAllByAltText("Ruang Tumbuh");
    expect(logos.length).toBeGreaterThanOrEqual(1);
  });

  it("menampilkan pesan sesi berakhir saat reason sesuai", () => {
    renderView("session_expired");

    // Should appear in both desktop and mobile forms
    const alerts = screen.getAllByText("Sesi berakhir. Silakan masuk lagi.");
    expect(alerts).toHaveLength(2);
  });

  it("tidak menampilkan pesan sesi berakhir untuk reason lain", () => {
    renderView("other");

    expect(
      screen.queryByText("Sesi berakhir. Silakan masuk lagi."),
    ).not.toBeInTheDocument();
  });
});