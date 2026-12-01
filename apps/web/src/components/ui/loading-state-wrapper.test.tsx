// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoadingStateWrapper } from "./loading-state-wrapper";

describe("LoadingStateWrapper", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("menampilkan animasi loading saat isLoading=true dan menyembunyikan konten anak", () => {
    render(
      <LoadingStateWrapper isLoading={true}>
        <div data-testid="real-content">Konten Utama</div>
      </LoadingStateWrapper>
    );

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByTestId("real-content")).not.toBeInTheDocument();
  });

  it("menampilkan konten anak langsung jika isLoading=false sejak awal", () => {
    render(
      <LoadingStateWrapper isLoading={false}>
        <div data-testid="real-content">Konten Utama</div>
      </LoadingStateWrapper>
    );

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByTestId("real-content")).toBeInTheDocument();
    expect(screen.getByText("Konten Utama")).toBeInTheDocument();
  });

  it("menahan loading minimal 3.6 detik lalu fade-out 300ms saat fetching selesai cepat (200ms)", () => {
    const { rerender } = render(
      <LoadingStateWrapper isLoading={true}>
        <div data-testid="real-content">Konten Utama</div>
      </LoadingStateWrapper>
    );

    // Fetching selesai dalam 200ms
    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender(
      <LoadingStateWrapper isLoading={false}>
        <div data-testid="real-content">Konten Utama</div>
      </LoadingStateWrapper>
    );

    // Konten sudah di-mount di background, namun overlay loading tetap bertahan
    expect(screen.getByTestId("real-content")).toBeInTheDocument();
    const overlay = screen.getByTestId("loading-overlay");
    expect(overlay).toBeInTheDocument();
    expect(overlay).toHaveAttribute("data-exiting", "false");
    expect(overlay).toHaveClass("opacity-100");

    // Majukan ke tepat 3600ms (sisa 3400ms) -> masuk fase fade-out
    act(() => {
      vi.advanceTimersByTime(3400);
    });
    expect(screen.getByTestId("loading-overlay")).toHaveAttribute("data-exiting", "true");
    expect(screen.getByTestId("loading-overlay")).toHaveClass("opacity-0");

    // Majukan 300ms untuk durasi fade-out -> overlay hilang sepenuhnya
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.queryByTestId("loading-overlay")).not.toBeInTheDocument();
    expect(screen.getByTestId("real-content")).toBeInTheDocument();
  });

  it("menerapkan teks kustom, speed='fast', dan durasi minimum 1.8s pada mode compact", () => {
    const { rerender } = render(
      <LoadingStateWrapper isLoading={true} compact={true} text="Memuat kartu...">
        <div data-testid="card-content">Isi Kartu</div>
      </LoadingStateWrapper>
    );

    expect(screen.getAllByText("Memuat kartu...").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("status")).toHaveAttribute("data-speed", "fast");

    // Selesai cepat dalam 150ms
    act(() => {
      vi.advanceTimersByTime(150);
    });
    rerender(
      <LoadingStateWrapper isLoading={false} compact={true} text="Memuat kartu...">
        <div data-testid="card-content">Isi Kartu</div>
      </LoadingStateWrapper>
    );

    // Tunggu sampai 1800ms (sisa 1650ms) -> fase fade-out
    act(() => {
      vi.advanceTimersByTime(1650);
    });
    expect(screen.getByTestId("loading-overlay")).toHaveAttribute("data-exiting", "true");

    // Selesai fade-out 300ms
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.queryByTestId("loading-overlay")).not.toBeInTheDocument();
  });
});
