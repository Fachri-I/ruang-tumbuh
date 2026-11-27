// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { dailySignupsFor } from "@/mocks/fixtures";
import { SignupTable, formatDayLabel } from "./signup-table";

describe("formatDayLabel", () => {
  it("memformat tanggal kalender WIB dalam bahasa Indonesia", () => {
    expect(formatDayLabel("2026-10-28")).toBe("Rabu, 28 Okt 2026");
  });

  it("mengembalikan nilai asli bila tanggal tidak sah", () => {
    expect(formatDayLabel("bukan-tanggal")).toBe("bukan-tanggal");
  });
});

describe("SignupTable (P-17)", () => {
  it("menampilkan 7 hari terakhir menurun beserta total periode", () => {
    render(<SignupTable series={dailySignupsFor(30).series} />);

    const table = screen.getByRole("table");

    expect(within(table).getByText("Rabu, 28 Okt 2026")).toBeInTheDocument();
    expect(within(table).getByText("Kamis, 22 Okt 2026")).toBeInTheDocument();
    expect(within(table).queryByText("Rabu, 21 Okt 2026")).toBeNull();
    expect(within(table).getByText("Total Periode")).toBeInTheDocument();
    expect(within(table).getByText("21")).toBeInTheDocument();
    expect(within(table).getByText("8")).toBeInTheDocument();
    expect(within(table).getAllByRole("row")).toHaveLength(9);
  });

  it("menampilkan pesan kosong saat deret tidak tersedia", () => {
    render(<SignupTable series={[]} />);

    expect(
      screen.getByText("Belum ada data untuk periode ini."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
