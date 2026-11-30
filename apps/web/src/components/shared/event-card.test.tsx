// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { EventSummary } from "@/lib/types/contracts";
import { EventCard } from "./event-card";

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

const EVENT: EventSummary = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  title: "Seminar Karier: Jalur Beasiswa Luar Negeri",
  category: "SEMINAR",
  posterUrl: null,
  location: "Aula Kampus 3",
  eventDate: "2026-11-15T03:00:00.000Z",
  registrationDeadline: "2099-11-13T16:59:00.000Z",
  maxQuota: 150,
  currentRegistered: 88,
  requiresSelection: false,
  status: "PUBLISHED",
  displayStatus: "OPEN",
  organizer: { id: "org-1", name: "HMJ Ekonomi Syariah" },
};

describe("EventCard", () => {
  it("membungkus seluruh kartu dengan tautan ke detail acara", () => {
    render(<EventCard event={EVENT} />);

    const link = screen.getByRole("link");

    expect(link).toHaveAttribute("href", `/events/${EVENT.id}`);
    expect(link).toHaveTextContent(EVENT.title);
  });

  it("menampilkan kategori, penyelenggara, jadwal, lokasi, dan kuota", () => {
    render(<EventCard event={EVENT} />);

    expect(screen.getByText("Seminar")).toBeInTheDocument();
    expect(screen.getByText("HMJ Ekonomi Syariah")).toBeInTheDocument();
    expect(
      screen.getByText("Minggu, 15 Nov 2026, 10.00 WIB"),
    ).toBeInTheDocument();
    expect(screen.getByText("Aula Kampus 3")).toBeInTheDocument();
    expect(screen.getByText("88 / 150 terisi")).toBeInTheDocument();
  });

  it("memakai gradien kategori saat poster tidak tersedia (selalu)", () => {
    const { container } = render(<EventCard event={EVENT} />);

    // Tidak ada img element (next/image tidak dipakai)
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    // Cek gradien pakai hardcoded color classes (design-stitch)
    const posterDiv = container.querySelector(".aspect-video");
    expect(posterDiv).not.toBeNull();
    expect(posterDiv).toHaveClass("from-cat-seminar-from");
    expect(posterDiv).toHaveClass("to-cat-seminar-to");
  });

  it("menampilkan badge status untuk acara yang tidak dibuka", () => {
    render(
      <EventCard
        event={{
          ...EVENT,
          displayStatus: "QUOTA_FULL",
          currentRegistered: 150,
        }}
      />,
    );

    expect(screen.getByText("Kuota Penuh")).toBeInTheDocument();
  });

  it("tidak menampilkan img poster (selalu pakai gradien kategori)", () => {
    render(
      <EventCard
        event={{ ...EVENT, posterUrl: "https://cdn.example/poster.jpg" }}
      />,
    );

    // Poster selalu gradien kategori, bukan next/image
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("menyimpan dan mengganti status favorit saat tombol bookmark diklik", () => {
    render(<EventCard event={EVENT} />);

    const bookmarkBtn = screen.getByRole("button", {
      name: "Simpan ke favorit",
    });
    expect(bookmarkBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(bookmarkBtn);

    expect(
      screen.getByRole("button", { name: "Hapus dari favorit" }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});