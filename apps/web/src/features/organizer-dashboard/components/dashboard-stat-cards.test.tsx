// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { DashboardStatCards } from "./dashboard-stat-cards";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("DashboardStatCards (P-19)", () => {
  it("menampilkan empat hitungan dan tautan tindak lanjut", () => {
    render(
      <DashboardStatCards
        counts={{
          totalEvents: 8,
          openEvents: 3,
          totalRegistered: 214,
          pendingSelection: 5,
        }}
      />,
    );

    // Component renders both desktop and mobile for labels only
    // Values and hints are shared (rendered once)
    expect(screen.getAllByText("Total acara")).toHaveLength(2);
    expect(screen.getByText("8")).toBeInTheDocument();
    expect(screen.getAllByText("Acara dibuka")).toHaveLength(2);
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getAllByText("Total terdaftar")).toHaveLength(2);
    expect(screen.getByText("214")).toBeInTheDocument();
    expect(screen.getAllByText("Menunggu seleksi")).toHaveLength(2);
    expect(screen.getByText("5")).toBeInTheDocument();
    // "· Tinjau" only appears once (in mobile hint)
    expect(screen.getByText("· Tinjau")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Total acara/ })).toHaveAttribute(
      "href",
      "/organizer/events",
    );
    expect(
      screen.getByRole("link", { name: /Menunggu seleksi/ }),
    ).toHaveAttribute("href", "/organizer/events?tab=open");
  });

  it("memformat angka ribuan dan tetap menampilkan nol", () => {
    render(
      <DashboardStatCards
        counts={{
          totalEvents: 0,
          openEvents: 0,
          totalRegistered: 1_250,
          pendingSelection: 0,
        }}
      />,
    );

    expect(screen.getByText("1.250")).toBeInTheDocument();
    expect(screen.getAllByText("0").length).toBeGreaterThanOrEqual(3);
  });
});
