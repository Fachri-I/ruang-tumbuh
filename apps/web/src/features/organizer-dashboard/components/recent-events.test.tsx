// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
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
    expect(screen.getByRole("link", { name: "Lihat semua" })).toHaveAttribute(
      "href",
      "/organizer/events",
    );
    expect(
      screen.getByRole("link", { name: "Buka Seminar Karier Teknologi" }),
    ).toHaveAttribute(
      "href",
      "/organizer/events/11111111-1111-4111-8111-111111111111/registrations",
    );
    expect(screen.getByText("Dibuka")).toBeInTheDocument();
    expect(screen.getByText("9 / 25 terisi")).toBeInTheDocument();
    expect(screen.getByText("2 menunggu seleksi")).toBeInTheDocument();
    expect(
      screen.getByRole("progressbar", { name: "Kuota terisi" }),
    ).toBeInTheDocument();
  });

  it("mengarahkan draf ke editor dan menjelaskan kuota yang belum diatur", () => {
    render(<RecentEvents events={[draftEvent]} />);

    expect(
      screen.getByRole("link", { name: "Buka Draf Kepanitiaan" }),
    ).toHaveAttribute(
      "href",
      "/organizer/events/22222222-2222-4222-8222-222222222222/edit",
    );
    expect(screen.getByText("Draf")).toBeInTheDocument();
    expect(screen.getByText("Belum dijadwalkan")).toBeInTheDocument();
    expect(screen.getByText("Kuota belum diatur")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("merender satu baris per acara", () => {
    render(<RecentEvents events={[openEvent, draftEvent]} />);

    const items = within(screen.getByRole("list")).getAllByRole("listitem");

    expect(items).toHaveLength(2);
  });
});
