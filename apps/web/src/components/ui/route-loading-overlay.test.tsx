// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  RouteLoadingOverlay,
  RouteLoadingProvider,
  useRouteLoading,
} from "./route-loading-overlay";

const mockUsePathname = vi.fn<() => string>(() => "/");

vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
}));

function ExplicitControls() {
  const { startLoading, stopLoading, isLoading } = useRouteLoading();
  return (
    <div>
      <span data-testid="ctx-is-loading">{isLoading ? "true" : "false"}</span>
      <button type="button" onClick={() => startLoading("Menyimpan data...")}>
        Mulai Request
      </button>
      <button
        type="button"
        onClick={() => startLoading("Berhasil masuk! Menyiapkan akun...")}
      >
        Login Sukses
      </button>
      <button type="button" onClick={() => stopLoading()}>
        Selesai Request
      </button>
    </div>
  );
}

describe("RouteLoadingOverlay & RouteLoadingProvider", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockUsePathname.mockReturnValue("/");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("Kondisi 1 (Initial Splash): tampil saat mount pertama minimal 3.6s + 300ms fade-out", () => {
    render(
      <RouteLoadingProvider>
        <main data-testid="home-page">Beranda</main>
      </RouteLoadingProvider>
    );

    const overlay = screen.getByTestId("global-route-loading-overlay");
    expect(overlay).toBeInTheDocument();
    expect(overlay).toHaveClass("z-[9999]");
    expect(overlay).toHaveAttribute("data-exiting", "false");

    // Sebelum 3.6s selesai -> masih tampil penuh
    act(() => {
      vi.advanceTimersByTime(3599);
    });
    expect(screen.getByTestId("global-route-loading-overlay")).toHaveAttribute(
      "data-exiting",
      "false"
    );

    // Genap 3.6s -> fase fade-out
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByTestId("global-route-loading-overlay")).toHaveAttribute(
      "data-exiting",
      "true"
    );

    // Setelah 300ms fade-out -> hilang
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(
      screen.queryByTestId("global-route-loading-overlay")
    ).not.toBeInTheDocument();
  });

  it("Navigasi menu biasa (klik link internal) berjalan instan tanpa memicu overlay", () => {
    render(
      <RouteLoadingProvider enableInitialSplash={false}>
        <nav>
          <a href="/events">Katalog Acara</a>
          <a href="/bantuan">Bantuan</a>
        </nav>
      </RouteLoadingProvider>
    );

    fireEvent.click(screen.getByRole("link", { name: "Katalog Acara" }));
    fireEvent.click(screen.getByRole("link", { name: "Bantuan" }));

    expect(
      screen.queryByTestId("global-route-loading-overlay")
    ).not.toBeInTheDocument();
  });

  it("Kondisi 2 (Explicit Request): startLoading() dan stopLoading() menjaga siklus minimal 3.6s + fade-out", () => {
    render(
      <RouteLoadingProvider enableInitialSplash={false}>
        <ExplicitControls />
      </RouteLoadingProvider>
    );

    expect(screen.getByTestId("ctx-is-loading")).toHaveTextContent("false");

    // Picu request eksplisit
    fireEvent.click(screen.getByRole("button", { name: "Mulai Request" }));

    expect(screen.getByTestId("ctx-is-loading")).toHaveTextContent("true");
    expect(screen.getByTestId("global-route-loading-overlay")).toBeInTheDocument();
    expect(screen.getByText("Menyimpan data...")).toBeInTheDocument();

    // Request selesai cepat dalam 200ms
    act(() => {
      vi.advanceTimersByTime(200);
    });
    fireEvent.click(screen.getByRole("button", { name: "Selesai Request" }));

    // Tetap tampil hingga genap 3600ms
    expect(screen.getByTestId("global-route-loading-overlay")).toHaveAttribute(
      "data-exiting",
      "false"
    );

    act(() => {
      vi.advanceTimersByTime(3400);
    });
    expect(screen.getByTestId("global-route-loading-overlay")).toHaveAttribute(
      "data-exiting",
      "true"
    );

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(
      screen.queryByTestId("global-route-loading-overlay")
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("ctx-is-loading")).toHaveTextContent("false");
  });

  it("Kondisi 3 (Auth Success Transition): menampilkan teks login dan menyelesaikan siklus setelah pathname berpindah", () => {
    mockUsePathname.mockReturnValue("/login");

    const { rerender } = render(
      <RouteLoadingProvider enableInitialSplash={false}>
        <ExplicitControls />
      </RouteLoadingProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Login Sukses" }));
    expect(
      screen.getByText("Berhasil masuk! Menyiapkan akun...")
    ).toBeInTheDocument();

    // Router redirect ke /student/registrations setelah 100ms
    act(() => {
      vi.advanceTimersByTime(100);
    });
    mockUsePathname.mockReturnValue("/student/registrations");
    rerender(
      <RouteLoadingProvider enableInitialSplash={false}>
        <ExplicitControls />
      </RouteLoadingProvider>
    );

    // Tetap tampil hingga genap 3600ms (sisa 3500ms)
    expect(screen.getByTestId("global-route-loading-overlay")).toHaveAttribute(
      "data-exiting",
      "false"
    );

    act(() => {
      vi.advanceTimersByTime(3500);
    });
    expect(screen.getByTestId("global-route-loading-overlay")).toHaveAttribute(
      "data-exiting",
      "true"
    );

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(
      screen.queryByTestId("global-route-loading-overlay")
    ).not.toBeInTheDocument();
  });

  it("merender RouteLoadingOverlay standalone dengan z-[9999]", () => {
    render(<RouteLoadingOverlay text="Memuat..." />);

    const overlay = screen.getByTestId("global-route-loading-overlay");
    expect(overlay).toBeInTheDocument();
    expect(overlay).toHaveClass("z-[9999]");
  });
});
