// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  ResponsiveTable,
  type ResponsiveTableColumn,
} from "./responsive-table";

interface Row {
  id: string;
  name: string;
  status: string;
}

const ROWS: Row[] = [
  { id: "1", name: "Nabila Rahma", status: "Menunggu" },
  { id: "2", name: "Budi Santoso", status: "Diterima" },
];

const COLUMNS: ResponsiveTableColumn<Row>[] = [
  { key: "name", header: "Pendaftar", cell: (row) => row.name },
  {
    key: "status",
    header: "Status",
    label: "Status pendaftaran",
    cell: (row) => row.status,
  },
];

describe("ResponsiveTable", () => {
  it("merender tabel dengan kepala kolom ber-scope", () => {
    render(
      <ResponsiveTable
        columns={COLUMNS}
        rows={ROWS}
        rowKey={(row) => row.id}
        caption="Daftar pendaftar"
      />,
    );

    const headers = screen.getAllByRole("columnheader");

    expect(headers).toHaveLength(2);
    expect(headers[0]).toHaveAttribute("scope", "col");
    expect(headers[0]).toHaveTextContent("Pendaftar");
    expect(screen.getByText("Daftar pendaftar")).toHaveClass("sr-only");
  });

  it("merender satu baris per data di tabel", () => {
    render(
      <ResponsiveTable
        columns={COLUMNS}
        rows={ROWS}
        rowKey={(row) => row.id}
      />,
    );

    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("memberi data-label pada sel kartu mobile", () => {
    const { container } = render(
      <ResponsiveTable
        columns={COLUMNS}
        rows={ROWS}
        rowKey={(row) => row.id}
      />,
    );

    expect(container.querySelector('[data-label="Pendaftar"]')).not.toBeNull();
    expect(
      container.querySelector('[data-label="Status pendaftaran"]'),
    ).not.toBeNull();
  });
});
