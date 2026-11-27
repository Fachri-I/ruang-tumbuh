// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QuotaMeter } from "./quota-meter";

describe("QuotaMeter", () => {
  it("mengekspos progressbar dengan nilai kuota", () => {
    render(<QuotaMeter current={88} max={150} />);

    const bar = screen.getByRole("progressbar", { name: "Kuota terisi" });

    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "150");
    expect(bar).toHaveAttribute("aria-valuenow", "88");
    expect(bar).toHaveAttribute("aria-valuetext", "88 dari 150 terisi");
    expect(screen.getByText("88 / 150 terisi")).toBeInTheDocument();
    expect(screen.getByText("59%")).toBeInTheDocument();
  });

  it("memakai warna peringatan saat kuota penuh", () => {
    render(<QuotaMeter current={40} max={40} />);

    expect(screen.getByText("40 / 40 terisi")).toHaveClass("text-warning-ink");
    expect(screen.getByText("100%")).toHaveClass("text-warning-ink");
  });

  it("tidak membagi nol saat kuota tidak tersedia", () => {
    render(<QuotaMeter current={0} max={0} />);

    expect(screen.getByText("0 / 0 terisi")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
  });
});
