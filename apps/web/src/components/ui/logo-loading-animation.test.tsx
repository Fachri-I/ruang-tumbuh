// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LogoLoadingAnimation } from "./logo-loading-animation";

describe("LogoLoadingAnimation", () => {
  it("merender elemen loading dengan atribut aksesibilitas yang tepat", () => {
    render(<LogoLoadingAnimation />);

    const statusEl = screen.getByRole("status");
    expect(statusEl).toBeInTheDocument();
    expect(statusEl).toHaveAttribute("aria-live", "polite");

    // Teks sr-only dan teks visual
    expect(screen.getAllByText("Memuat Ruang Tumbuh...").length).toBeGreaterThanOrEqual(1);
  });

  it("merender 3 titik ellipsis untuk animasi berkedip bergantian", () => {
    const { container } = render(<LogoLoadingAnimation />);

    expect(container.querySelector(".rt-dot-1")).toBeInTheDocument();
    expect(container.querySelector(".rt-dot-2")).toBeInTheDocument();
    expect(container.querySelector(".rt-dot-3")).toBeInTheDocument();
  });

  it("merender elemen-elemen inti logo (tile, lembar buku, tunas, fajar emas)", () => {
    const { container } = render(<LogoLoadingAnimation />);

    expect(container.querySelector(".rt-tile")).toBeInTheDocument();
    expect(container.querySelector(".rt-book-left")).toBeInTheDocument();
    expect(container.querySelector(".rt-book-right")).toBeInTheDocument();
    expect(container.querySelector(".rt-spine")).toBeInTheDocument();
    expect(container.querySelector(".rt-sprout")).toBeInTheDocument();
    expect(container.querySelector(".rt-leaf-left")).toBeInTheDocument();
    expect(container.querySelector(".rt-leaf-right")).toBeInTheDocument();
    expect(container.querySelector(".rt-spark")).toBeInTheDocument();
  });

  it("dapat menampilkan teks kustom", () => {
    render(<LogoLoadingAnimation text="Sedang mengambil data peserta..." />);

    expect(screen.getByText("Sedang mengambil data peserta...")).toBeInTheDocument();
  });

  it("menyembunyikan teks visual jika showText=false namun mempertahankan teks aksesibilitas", () => {
    render(<LogoLoadingAnimation showText={false} text="Memproses pendaftaran..." />);

    // Screen reader tetap bisa membaca teks
    expect(screen.getByText("Memproses pendaftaran...")).toHaveClass("sr-only");
  });

  it("menerapkan ukuran eksplisit saat responsiveSize=false", () => {
    const { container } = render(
      <LogoLoadingAnimation size={80} responsiveSize={false} />
    );

    const svg = container.querySelector("svg");
    expect(svg).toHaveStyle({ width: "80px", height: "80px" });
  });

  it("mendukung prop speed='normal' (3.6s) dan speed='fast' (1.8s)", () => {
    const { rerender } = render(<LogoLoadingAnimation speed="normal" />);
    const statusEl = screen.getByRole("status");

    expect(statusEl).toHaveAttribute("data-speed", "normal");
    expect(statusEl.style.getPropertyValue("--rt-cycle")).toBe("3.6s");

    rerender(<LogoLoadingAnimation speed="fast" />);
    expect(statusEl).toHaveAttribute("data-speed", "fast");
    expect(statusEl.style.getPropertyValue("--rt-cycle")).toBe("1.8s");
  });
});
