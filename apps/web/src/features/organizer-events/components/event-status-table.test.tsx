// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { organizerEventListItemFixture } from "@/mocks/fixtures";
import { EventStatusTable } from "./event-status-table";

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));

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

const DRAFT = organizerEventListItemFixture({
  id: "11111111-1111-4111-8111-111111111111",
  title: "Draf Rekrutmen Panitia",
});

const OPEN = organizerEventListItemFixture({
  id: "22222222-2222-4222-8222-222222222222",
  title: "Seminar AI untuk Karier",
  category: "SEMINAR",
  requiresSelection: false,
  currentRegistered: 72,
  maxQuota: 100,
  pendingCount: 5,
  status: "PUBLISHED",
  displayStatus: "OPEN",
});

const ENDED = organizerEventListItemFixture({
  id: "33333333-3333-4333-8333-333333333333",
  title: "Diskusi Terbuka Organisasi",
  category: "LAINNYA",
  requiresSelection: false,
  status: "PUBLISHED",
  displayStatus: "ENDED",
});

const CANCELLED = organizerEventListItemFixture({
  id: "44444444-4444-4444-8444-444444444444",
  title: "Workshop yang Dibatalkan",
  category: "WORKSHOP",
  requiresSelection: false,
  status: "CANCELLED",
  displayStatus: "CANCELLED",
});

function renderTable(events = [DRAFT, OPEN, ENDED, CANCELLED]) {
  const onCancel = vi.fn();
  const onDelete = vi.fn();

  render(
    <EventStatusTable
      events={events}
      onCancel={onCancel}
      onDelete={onDelete}
    />,
  );

  // Tabel desktop dan kartu mobile sama-sama ada di DOM; uji tabelnya saja.
  return { onCancel, onDelete, table: within(screen.getByRole("table")) };
}

describe("EventStatusTable (P-12)", () => {
  it("menampilkan draf dengan Edit dan Hapus", async () => {
    const user = userEvent.setup();
    const { onDelete, table } = renderTable([DRAFT]);

    expect(
      table.getByRole("link", { name: `Edit ${DRAFT.title}` }),
    ).toHaveAttribute("href", `/organizer/events/${DRAFT.id}/edit`);
    expect(
      table.queryByRole("link", { name: `Pendaftar ${DRAFT.title}` }),
    ).toBeNull();
    expect(
      table.queryByRole("button", { name: `Batalkan ${DRAFT.title}` }),
    ).toBeNull();

    await user.click(
      table.getByRole("button", { name: `Hapus ${DRAFT.title}` }),
    );
    expect(onDelete).toHaveBeenCalledWith(DRAFT);
  });

  it("menampilkan acara terbit dengan Edit, Pendaftar, dan Batalkan", async () => {
    const user = userEvent.setup();
    const { onCancel, table } = renderTable([OPEN]);

    expect(
      table.getByRole("link", { name: `Edit ${OPEN.title}` }),
    ).toHaveAttribute("href", `/organizer/events/${OPEN.id}/edit`);
    expect(
      table.getByRole("link", { name: `Pendaftar ${OPEN.title}` }),
    ).toHaveAttribute("href", `/organizer/events/${OPEN.id}/registrations`);
    expect(
      table.queryByRole("button", { name: `Hapus ${OPEN.title}` }),
    ).toBeNull();

    await user.click(
      table.getByRole("button", { name: `Batalkan ${OPEN.title}` }),
    );
    expect(onCancel).toHaveBeenCalledWith(OPEN);
  });

  it("hanya menampilkan Pendaftar untuk acara selesai dan dibatalkan", () => {
    const { table } = renderTable([ENDED, CANCELLED]);

    for (const event of [ENDED, CANCELLED]) {
      expect(
        table.getByRole("link", { name: `Pendaftar ${event.title}` }),
      ).toHaveAttribute("href", `/organizer/events/${event.id}/registrations`);
      expect(
        table.queryByRole("link", { name: `Edit ${event.title}` }),
      ).toBeNull();
      expect(
        table.queryByRole("button", { name: `Batalkan ${event.title}` }),
      ).toBeNull();
      expect(
        table.queryByRole("button", { name: `Hapus ${event.title}` }),
      ).toBeNull();
    }
  });

  it("menampilkan lencana seleksi, jumlah pendaftar, dan status", () => {
    const { table } = renderTable([{ ...OPEN, requiresSelection: true }]);

    expect(table.getByText("Dengan seleksi")).toBeInTheDocument();
    expect(table.getByText("72 / 100")).toBeInTheDocument();
    expect(table.getByText("5 menunggu seleksi")).toBeInTheDocument();
    expect(table.getByText("Dibuka")).toBeInTheDocument();
  });

  it("memakai teks pengganti saat jadwal atau kuota belum diisi", () => {
    const { table } = renderTable([
      organizerEventListItemFixture({
        eventDate: null,
        registrationDeadline: null,
        maxQuota: null,
        category: null,
      }),
    ]);

    expect(table.getByText("Belum dijadwalkan")).toBeInTheDocument();
    expect(table.getByText("Belum diatur")).toBeInTheDocument();
    expect(table.getByText("Belum dikategorikan")).toBeInTheDocument();
  });
});
