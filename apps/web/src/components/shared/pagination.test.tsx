// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Pagination } from "./pagination";

const META = { page: 1, pageSize: 10, totalItems: 24, totalPages: 3 };

describe("Pagination", () => {
  it("menampilkan posisi halaman dan menonaktifkan Sebelumnya di awal", () => {
    render(<Pagination meta={META} onPage={() => {}} />);

    expect(screen.getByText("Halaman 1 dari 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sebelumnya/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Berikutnya/ })).toBeEnabled();
  });

  it("memanggil onPage dengan halaman berikutnya", async () => {
    const user = userEvent.setup();
    const onPage = vi.fn();

    render(<Pagination meta={META} onPage={onPage} />);
    await user.click(screen.getByRole("button", { name: /Berikutnya/ }));

    expect(onPage).toHaveBeenCalledWith(2);
  });

  it("menonaktifkan Berikutnya di halaman terakhir", () => {
    render(<Pagination meta={{ ...META, page: 3 }} onPage={() => {}} />);

    expect(screen.getByText("Halaman 3 dari 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Berikutnya/ })).toBeDisabled();
  });

  it("memakai navigasi berlabel untuk pembaca layar", () => {
    render(<Pagination meta={META} onPage={() => {}} />);

    expect(
      screen.getByRole("navigation", { name: "Navigasi halaman" }),
    ).toBeInTheDocument();
  });
});
