// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RegistrantEventMeta } from "@/lib/types/contracts";
import { RegistrantSummaryCards } from "./registrant-summary-cards";

const event: RegistrantEventMeta = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Seminar Karier Teknologi",
  requiresSelection: true,
  maxQuota: 25,
  currentRegistered: 9,
  status: "PUBLISHED",
  displayStatus: "OPEN",
  dynamicFormSchema: [],
};

const counts = {
  all: 28,
  PENDING: 14,
  REGISTERED: 9,
  REJECTED: 3,
  CANCELLED: 2,
};

describe("RegistrantSummaryCards (P-14)", () => {
  it("menampilkan angka tab dan meter kuota", () => {
    render(<RegistrantSummaryCards counts={counts} event={event} />);

    expect(screen.getByText("Diterima")).toBeInTheDocument();
    expect(screen.getAllByText("9 / 25 terisi").length).toBeGreaterThan(0);
    expect(screen.getByText("36%")).toBeInTheDocument();
    expect(screen.getByText("14")).toBeInTheDocument();
    expect(screen.getByText("Perlu ditinjau")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(
      screen.getByRole("progressbar", { name: "Kuota terisi" }),
    ).toBeInTheDocument();
  });

  it("memakai label Terdaftar dan tanpa meter saat kuota belum diatur", () => {
    render(
      <RegistrantSummaryCards
        counts={{ ...counts, REGISTERED: 5 }}
        event={{ ...event, requiresSelection: false, maxQuota: null }}
      />,
    );

    expect(screen.getByText("Terdaftar")).toBeInTheDocument();
    expect(screen.getByText("Kuota belum diatur")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("menandai kuota penuh dengan teks, bukan hanya warna", () => {
    render(
      <RegistrantSummaryCards
        counts={{ ...counts, REGISTERED: 25 }}
        event={{ ...event, currentRegistered: 25 }}
      />,
    );

    expect(screen.getByText("25 / 25 terisi (Penuh)")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
  });
});
