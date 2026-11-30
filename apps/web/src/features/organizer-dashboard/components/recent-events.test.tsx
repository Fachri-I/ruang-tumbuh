// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { organizerEventFixture } from "@/mocks/fixtures";
import { RecentEvents } from "./recent-events";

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

const openEvent = organizerEventFixture({
  id: "11111111-1111-4111-8111-111111111111",
  title: "Seminar Karier Teknologi",
  status: "PUBLISHED",
  displayStatus: "OPEN",
  eventDate: "2030-06-01T02:00:00.000Z",
  registrationDeadline: "2030-05-25T16:59:00.000Z",
  maxQuota: 25,
  currentRegistered: 9,
  pendingCount: 2,
  updatedAt: "2026-11-20T02:00:00.000Z",
});

const draftEvent = organizerEventFixture({
  id: "22222222-2222-4222-8222-222222222222",
  title: "Draf Kepanitiaan",
  status: "DRAFT",
  displayStatus: "DRAFT",
  eventDate: null,
  registrationDeadline: null,
  maxQuota: null,
  currentRegistered: 0,
  pendingCount: 0,
  updatedAt: "2026-11-19T02:00:00.000Z",
});

describe("RecentEvents (P-19)", () => {
  it("menampilkan acara, status, jadwal, kuota, dan seleksi menunggu", () => {
    render(<RecentEvents events={[openEvent]} />);

    expect(
      screen.getByRole("heading", { name: "Acara terbaru" }),
    ).toBeInTheDocument();
    // No "Lihat semua" button in design reference
    // Link name includes all child text, use regex to match title
    // Component renders both desktop and mobile versions -> 2 links per event
    const links = screen.getAllByRole("link", { name: /Seminar Karier Teknologi/ });
    expect(links.length).toBe(2); // desktop + mobile
    expect(links[0]).toHaveAttribute(
      "href",
      "/organizer/events/11111111-1111-4111-8111-111111111111/registrations",
    );
    // "Dibuka" appears in both desktop and mobile versions
    expect(screen.getAllByText("Dibuka")).toHaveLength(2);
    // "9 / 25 terisi" appears in both desktop and mobile versions
    expect(screen.getAllByText("9 / 25 terisi")).toHaveLength(2);
    // "2 menunggu seleksi" only appears in desktop version
    expect(screen.getByText("2 menunggu seleksi")).toBeInTheDocument();
  });

  it("mengarahkan draf ke editor dan menjelaskan kuota yang belum diatur", () => {
    render(<RecentEvents events={[draftEvent]} />);

    const links = screen.getAllByRole("link", { name: /Draf Kepanitiaan/ });
    expect(links.length).toBe(2); // desktop + mobile
    expect(links[0]).toHaveAttribute(
      "href",
      "/organizer/events/22222222-2222-4222-8222-222222222222/edit",
    );
    // "Draf" appears in both desktop and mobile versions
    expect(screen.getAllByText("Draf")).toHaveLength(2);
    // "Belum dijadwalkan" appears in both desktop and mobile versions
    expect(screen.getAllByText("Belum dijadwalkan")).toHaveLength(2);
    // "Kuota belum diatur" appears in both desktop and mobile versions
    expect(screen.getAllByText("Kuota belum diatur")).toHaveLength(2);
  });

  it("merender satu baris per acara per breakpoint (desktop + mobile)", () => {
    render(<RecentEvents events={[openEvent, draftEvent]} />);

    const links = screen.getAllByRole("link", { name: /./ });
    // Filter to only event links (exclude any other links)
    const eventLinks = links.filter((link) =>
      link.getAttribute("href")?.startsWith("/organizer/events/")
    );
    // 2 events * 2 breakpoints (desktop + mobile) = 4 links
    expect(eventLinks).toHaveLength(4);
  });
});
