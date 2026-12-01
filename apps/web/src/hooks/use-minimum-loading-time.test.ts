// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMinimumLoadingTime } from "./use-minimum-loading-time";

describe("useMinimumLoadingTime", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("mengembalikan showLoading=false sejak awal jika isLoading=false", () => {
    const { result } = renderHook(() => useMinimumLoadingTime(false));

    expect(result.current.showLoading).toBe(false);
    expect(result.current.isExiting).toBe(false);
  });

  it("menahan loading hingga minimal 3600ms lalu fase fade-out 300ms saat loading selesai cepat (200ms)", () => {
    const { result, rerender } = renderHook(
      ({ isLoading }) => useMinimumLoadingTime(isLoading),
      { initialProps: { isLoading: true } }
    );

    expect(result.current.showLoading).toBe(true);
    expect(result.current.isExiting).toBe(false);

    // Loading selesai sangat cepat setelah 200ms
    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender({ isLoading: false });

    // Pada 200ms, loading HARUS masih tampil penuh
    expect(result.current.showLoading).toBe(true);
    expect(result.current.isExiting).toBe(false);

    // Maju 3399ms (total 3599ms) -> masih belum keluar
    act(() => {
      vi.advanceTimersByTime(3399);
    });
    expect(result.current.showLoading).toBe(true);
    expect(result.current.isExiting).toBe(false);

    // Maju 1ms lagi (genap 3600ms) -> masuk fase fade-out (isExiting=true)
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.showLoading).toBe(true);
    expect(result.current.isExiting).toBe(true);

    // Selama fase exit 300ms masih tampil
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(result.current.showLoading).toBe(true);
    expect(result.current.isExiting).toBe(true);

    // Genap 300ms fade-out -> selesai dan di-unmount
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.showLoading).toBe(false);
    expect(result.current.isExiting).toBe(false);
  });

  it("langsung masuk fase fade-out saat loading memakan waktu lebih lama dari minDuration", () => {
    const { result, rerender } = renderHook(
      ({ isLoading }) =>
        useMinimumLoadingTime(isLoading, { minDuration: 3600, exitDuration: 300 }),
      { initialProps: { isLoading: true } }
    );

    // Loading berlangsung lama: 5000ms (> 3600ms)
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.showLoading).toBe(true);
    expect(result.current.isExiting).toBe(false);

    // Selesai -> langsung masuk fase fade-out
    rerender({ isLoading: false });
    expect(result.current.showLoading).toBe(true);
    expect(result.current.isExiting).toBe(true);

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.showLoading).toBe(false);
    expect(result.current.isExiting).toBe(false);
  });

  it("membatalkan timer keluar jika isLoading kembali true sebelum selesai", () => {
    const { result, rerender } = renderHook(
      ({ isLoading }) => useMinimumLoadingTime(isLoading),
      { initialProps: { isLoading: true } }
    );

    act(() => {
      vi.advanceTimersByTime(3600);
    });
    rerender({ isLoading: false });
    expect(result.current.isExiting).toBe(true);

    // Di tengah fade-out (100ms), loading dimulai lagi
    act(() => {
      vi.advanceTimersByTime(100);
    });
    rerender({ isLoading: true });
    expect(result.current.showLoading).toBe(true);
    expect(result.current.isExiting).toBe(false);

    // Lewati sisa timer lama (500ms) -> tetap tampil karena loading baru aktif
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.showLoading).toBe(true);
    expect(result.current.isExiting).toBe(false);
  });
});
