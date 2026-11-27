// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./confirm-dialog";

function renderDialog(
  overrides: Partial<Parameters<typeof ConfirmDialog>[0]> = {},
) {
  const onClose = vi.fn();
  const onConfirm = vi.fn().mockResolvedValue(undefined);

  render(
    <ConfirmDialog
      open
      title="Batalkan pendaftaran?"
      description="Pendaftaran yang dibatalkan tidak dapat dikembalikan."
      confirmLabel="Ya, batalkan"
      onConfirm={onConfirm}
      onClose={onClose}
      {...overrides}
    />,
  );

  return { onClose, onConfirm };
}

describe("ConfirmDialog", () => {
  it("tidak merender apa pun saat tertutup", () => {
    renderDialog({ open: false });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("menampilkan judul dan deskripsi sebagai dialog berlabel", () => {
    renderDialog();

    const dialog = screen.getByRole("dialog");

    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleName("Batalkan pendaftaran?");
    expect(
      screen.getByText("Pendaftaran yang dibatalkan tidak dapat dikembalikan."),
    ).toBeInTheDocument();
  });

  it("menjalankan onConfirm lalu menutup dialog", async () => {
    const user = userEvent.setup();
    const { onConfirm, onClose } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Ya, batalkan" }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("menampilkan state loading selama onConfirm berjalan", async () => {
    let finish: () => void = () => {};
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const onClose = vi.fn();

    render(
      <ConfirmDialog
        open
        title="Hapus draf?"
        description="Hanya draf yang dapat dihapus."
        confirmLabel="Hapus draf"
        tone="danger"
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );

    const confirm = screen.getByRole("button", { name: "Hapus draf" });

    await act(async () => {
      fireEvent.click(confirm);
    });

    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAttribute("aria-busy", "true");
    expect(confirm).toHaveClass("bg-danger");

    await act(async () => {
      finish();
    });

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("menutup dialog lewat tombol Kembali", async () => {
    const user = userEvent.setup();
    const { onClose, onConfirm } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Kembali" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
