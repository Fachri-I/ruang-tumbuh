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

  it("selalu menampilkan gambar poster asli kategori saat posterUrl kosong (tanpa gradien default)", () => {
    const { container } = render(<EventCard event={EVENT} />);

    const img = screen.getByRole("img", { name: `Poster ${EVENT.title}` });
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute("src", "/images/posters/seminar.jpg");

    const posterDiv = container.querySelector(".aspect-video");
    expect(posterDiv).not.toBeNull();
    expect(posterDiv).not.toHaveClass("from-cat-seminar-from");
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

  it("menampilkan img poster saat posterUrl tersedia", () => {
    render(
      <EventCard
        event={{ ...EVENT, posterUrl: "https://cdn.example/poster.jpg" }}
      />,
    );

    const img = screen.getByRole("img", { name: `Poster ${EVENT.title}` });
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute("src", "https://cdn.example/poster.jpg");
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