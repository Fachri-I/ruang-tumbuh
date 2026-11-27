// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { AdminVerificationQueueItem } from "@/lib/types/contracts";
import { VerificationQueueTable } from "./verification-queue-table";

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

const PENDING: AdminVerificationQueueItem = {
  id: "88888888-8888-4888-8888-888888888881",
  status: "PENDING",
  createdAt: "2026-12-11T02:20:00.000Z",
  reviewedAt: null,
  documentCount: 3,
  isOverdue: true,
  organization: {
    id: "99999999-9999-4999-8999-999999999901",
    name: "HIMA Informatika",
    email: "himatif@univ.ac.id",
  },
};

const APPROVED: AdminVerificationQueueItem = {
  id: "88888888-8888-4888-8888-888888888887",
  status: "APPROVED",
  createdAt: "2026-12-01T03:00:00.000Z",
  reviewedAt: "2026-12-02T04:00:00.000Z",
  documentCount: 2,
  isOverdue: false,
  organization: {
    id: "99999999-9999-4999-8999-999999999907",
    name: "HMJ Ekonomi Syariah",
    email: "hmj.ekonomi@uin-walisongo.ac.id",
  },
};

describe("VerificationQueueTable (P-15)", () => {
  it("menampilkan organisasi, berkas, status, dan aksi Tinjau", () => {
    render(<VerificationQueueTable items={[PENDING]} />);

    const table = screen.getByRole("table");

    expect(within(table).getByText("HIMA Informatika")).toBeInTheDocument();
    expect(within(table).getByText("himatif@univ.ac.id")).toBeInTheDocument();
    expect(within(table).getByText("3 berkas")).toBeInTheDocument();
    expect(within(table).getByText("Menunggu verifikasi")).toBeInTheDocument();
    expect(
      within(table).getByText("Melewati 2 hari kerja"),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("link", { name: "Tinjau HIMA Informatika" }),
    ).toHaveAttribute(
      "href",
      "/verifications/88888888-8888-4888-8888-888888888881",
    );
    expect(
      within(table).getAllByText("Diajukan").length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("memakai label Detail dan tanggal keputusan untuk status final", () => {
    render(<VerificationQueueTable items={[APPROVED]} />);

    const table = screen.getByRole("table");

    expect(within(table).getByText("Terverifikasi")).toBeInTheDocument();
    expect(within(table).getByText("Diputuskan")).toBeInTheDocument();
    expect(
      within(table).getByRole("link", { name: "Detail HMJ Ekonomi Syariah" }),
    ).toHaveAttribute(
      "href",
      "/verifications/88888888-8888-4888-8888-888888888887",
    );
    expect(
      within(table).queryByText("Melewati 2 hari kerja"),
    ).not.toBeInTheDocument();
  });
});
