// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { registrantFixture } from "@/mocks/fixtures";
import { RegistrantTable, registrantInitials } from "./registrant-table";

const pending = registrantFixture({
  id: "11111111-1111-4111-8111-111111111111",
  student: {
    fullName: "Budi Santoso",
    email: "budi@univ.ac.id",
    nim: "2206012345",
  },
});

const registered = registrantFixture({
  id: "22222222-2222-4222-8222-222222222222",
  status: "REGISTERED",
  student: {
    fullName: "Citra Lestari",
    email: "citra@univ.ac.id",
    nim: null,
  },
});

function renderTable(
  overrides: Partial<ComponentProps<typeof RegistrantTable>> = {},
) {
  const handlers = {
    onViewAnswers: vi.fn(),
    onAccept: vi.fn(),
    onReject: vi.fn(),
  };

  render(
    <RegistrantTable
      registrants={[pending, registered]}
      requiresSelection
      currentRegistered={1}
      maxQuota={5}
      {...handlers}
      {...overrides}
    />,
  );

  return { ...handlers, table: within(screen.getByRole("table")) };
}

describe("registrantInitials", () => {
  it("mengambil dua inisial kata pertama", () => {
    expect(registrantInitials("Budi Santoso")).toBe("BS");
    expect(registrantInitials("  Citra   Dewi Lestari ")).toBe("CD");
  });

  it("memakai tanda tanya untuk nama kosong", () => {
    expect(registrantInitials("   ")).toBe("?");
  });
});

describe("RegistrantTable (P-14)", () => {
  it("menampilkan identitas, status, dan aksi untuk PENDING", () => {
    const { table } = renderTable();

    expect(table.getByText("Budi Santoso")).toBeInTheDocument();
    expect(table.getByText("budi@univ.ac.id")).toBeInTheDocument();
    expect(table.getByText("NIM 2206012345")).toBeInTheDocument();
    expect(table.getByText("Menunggu seleksi")).toBeInTheDocument();
    expect(table.getByText("Diterima")).toBeInTheDocument();
    expect(
      table.getByRole("button", { name: "Terima Budi Santoso" }),
    ).toBeEnabled();
    expect(
      table.getByRole("button", { name: "Tolak Budi Santoso" }),
    ).toBeInTheDocument();
    expect(
      table.queryByRole("button", { name: "Terima Citra Lestari" }),
    ).toBeNull();
  });

  it("menonaktifkan Terima saat kuota penuh", () => {
    const { table } = renderTable({ currentRegistered: 5, maxQuota: 5 });
    const accept = table.getByRole("button", { name: "Terima Budi Santoso" });

    expect(accept).toBeDisabled();
    expect(accept).toHaveAttribute("title", "Kuota sudah penuh");
  });

  it("tanpa seleksi tidak menampilkan Terima/Tolak dan memakai label Terdaftar", () => {
    const { table } = renderTable({ requiresSelection: false });

    expect(table.queryByRole("button", { name: /Terima/ })).toBeNull();
    expect(table.queryByRole("button", { name: /Tolak/ })).toBeNull();
    expect(table.getByText("Terdaftar")).toBeInTheDocument();
  });

  it("memanggil aksi dengan pendaftar yang dipilih", async () => {
    const user = userEvent.setup();
    const { table, onViewAnswers, onAccept, onReject } = renderTable();

    await user.click(
      table.getByRole("button", { name: "Lihat jawaban Budi Santoso" }),
    );
    await user.click(
      table.getByRole("button", { name: "Terima Budi Santoso" }),
    );
    await user.click(table.getByRole("button", { name: "Tolak Budi Santoso" }));

    expect(onViewAnswers).toHaveBeenCalledWith(pending);
    expect(onAccept).toHaveBeenCalledWith(pending);
    expect(onReject).toHaveBeenCalledWith(pending);
  });
});
