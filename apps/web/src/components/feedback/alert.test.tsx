// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Alert } from "./alert";

describe("Alert", () => {
  it("memakai role alert untuk peringatan dan bahaya", () => {
    const { rerender } = render(
      <Alert tone="warning" title="Perhatian">
        Kuota hampir penuh.
      </Alert>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Kuota hampir penuh.");

    rerender(
      <Alert tone="danger" title="Gagal">
        Terjadi kesalahan.
      </Alert>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Terjadi kesalahan.");
  });

  it("memakai role status untuk pesan sukses", () => {
    render(
      <Alert tone="success" title="Tersimpan">
        Perubahan berhasil disimpan.
      </Alert>,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Perubahan berhasil disimpan.",
    );
  });

  it("tidak memberi role live pada info", () => {
    render(<Alert tone="info">Informasi tambahan.</Alert>);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("merender tombol aksi", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <Alert
        tone="warning"
        action={
          <button type="button" onClick={onClick}>
            Coba lagi
          </button>
        }
      >
        Gagal memuat data.
      </Alert>,
    );

    await user.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("memakai token warna sesuai tone", () => {
    render(<Alert tone="danger">Galat.</Alert>);

    expect(screen.getByRole("alert")).toHaveClass(
      "bg-danger-bg",
      "border-danger-border",
      "text-danger-ink",
    );
  });
});
