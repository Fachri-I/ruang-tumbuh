// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatCountdown, useCooldown } from "./use-cooldown";

describe("formatCountdown", () => {
  it("memformat detik menjadi mm:ss", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(8)).toBe("00:08");
    expect(formatCountdown(60)).toBe("01:00");
    expect(formatCountdown(125)).toBe("02:05");
  });

  it("tidak pernah menampilkan angka negatif", () => {
    expect(formatCountdown(-5)).toBe("00:00");
  });
});

describe("useCooldown", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("berkurang satu detik sampai nol", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useCooldown(2));

    expect(result.current[0]).toBe(2);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current[0]).toBe(1);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current[0]).toBe(0);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current[0]).toBe(0);
  });
});
