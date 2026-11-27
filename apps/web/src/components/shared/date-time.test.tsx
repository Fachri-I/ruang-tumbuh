// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DateTime } from "./date-time";

const EVENT_DATE = "2026-11-15T03:00:00.000Z";

describe("DateTime", () => {
  it("merender elemen time dengan nilai ISO asli", () => {
    const { container } = render(<DateTime value={EVENT_DATE} />);

    const time = container.querySelector("time");

    expect(time).toHaveAttribute("datetime", EVENT_DATE);
  });

  it("menampilkan tanggal dan jam dengan zona yang diberikan", () => {
    render(<DateTime value={EVENT_DATE} timeZone="Asia/Jakarta" />);

    expect(
      screen.getByText("Minggu, 15 Nov 2026, 10.00 WIB"),
    ).toBeInTheDocument();
  });

  it("mendukung mode date dan time", () => {
    const { rerender } = render(
      <DateTime value={EVENT_DATE} mode="date" timeZone="Asia/Jayapura" />,
    );

    expect(screen.getByText("Minggu, 15 Nov 2026")).toBeInTheDocument();

    rerender(
      <DateTime value={EVENT_DATE} mode="time" timeZone="Asia/Makassar" />,
    );

    expect(screen.getByText("11.00 WITA")).toBeInTheDocument();
  });

  it("menandai nilai tidak valid dengan tanda pisah", () => {
    render(<DateTime value="bukan-tanggal" />);

    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
