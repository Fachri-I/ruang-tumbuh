// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "./status-badge";

describe("StatusBadge", () => {
  it("menampilkan label acara dan tone token", () => {
    render(<StatusBadge kind="event" value="QUOTA_FULL" />);

    const badge = screen.getByText("Kuota Penuh");

    expect(badge).toHaveClass("bg-warning-bg", "text-warning-ink");
  });

  it("membedakan Terdaftar dan Diterima pada pendaftaran", () => {
    const { rerender } = render(
      <StatusBadge kind="registration" value="REGISTERED" />,
    );

    expect(screen.getByText("Terdaftar")).toBeInTheDocument();

    rerender(
      <StatusBadge kind="registration" value="REGISTERED" requiresSelection />,
    );

    expect(screen.getByText("Diterima")).toBeInTheDocument();
  });

  it("memakai tone info untuk NEED_MORE_DOCS", () => {
    render(<StatusBadge kind="verification" value="NEED_MORE_DOCS" />);

    expect(screen.getByText("Perlu dokumen tambahan")).toHaveClass(
      "bg-info-bg",
      "text-info-ink",
    );
  });

  it("menyembunyikan titik warna dari pembaca layar", () => {
    const { container } = render(<StatusBadge kind="event" value="OPEN" />);

    const dot = container.querySelector("span[aria-hidden='true']");

    expect(dot).not.toBeNull();
    expect(dot).toHaveClass("bg-current");
  });
});
