// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TabFilter } from "./tab-filter";

const TABS = [
  { value: "all", label: "Semua", count: 12 },
  { value: "pending", label: "Menunggu", count: 3 },
  { value: "accepted", label: "Diterima" },
];

describe("TabFilter", () => {
  it("menandai tab aktif dengan aria-selected", () => {
    render(<TabFilter tabs={TABS} value="pending" onChange={() => {}} />);

    expect(screen.getByRole("tab", { name: /Menunggu/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tab", { name: /Semua/ })).toHaveAttribute(
      "aria-selected",
      "false",
    );
  });

  it("menampilkan jumlah pada pill", () => {
    render(<TabFilter tabs={TABS} value="all" onChange={() => {}} />);

    expect(screen.getByText("12")).toBeInTheDocument();
  });

  it("memanggil onChange saat tab diklik", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<TabFilter tabs={TABS} value="all" onChange={onChange} />);

    await user.click(screen.getByRole("tab", { name: /Diterima/ }));

    expect(onChange).toHaveBeenCalledWith("accepted");
  });

  it("memindahkan pilihan dengan panah kanan dan kiri", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { rerender } = render(
      <TabFilter tabs={TABS} value="all" onChange={onChange} />,
    );

    screen.getByRole("tab", { name: /Semua/ }).focus();
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith("pending");

    rerender(<TabFilter tabs={TABS} value="pending" onChange={onChange} />);
    await user.keyboard("{ArrowLeft}");
    expect(onChange).toHaveBeenLastCalledWith("all");
  });

  it("memakai roving tabindex agar hanya satu tab di urutan Tab", () => {
    render(<TabFilter tabs={TABS} value="pending" onChange={() => {}} />);

    expect(screen.getByRole("tab", { name: /Menunggu/ })).toHaveAttribute(
      "tabindex",
      "0",
    );
    expect(screen.getByRole("tab", { name: /Semua/ })).toHaveAttribute(
      "tabindex",
      "-1",
    );
  });
});
