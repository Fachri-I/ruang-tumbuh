// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { Inbox } from "lucide-react";
import { describe, expect, it } from "vitest";
import { EmptyState } from "./empty-state";

describe("EmptyState", () => {
  it("menampilkan ikon, judul, deskripsi, dan satu tindakan", () => {
    render(
      <EmptyState
        icon={<Inbox />}
        title="Belum ada pendaftaran"
        description="Jelajahi berbagai kegiatan kampus dan daftarkan diri Anda."
        action={<a href="/student/katalog">Lihat katalog</a>}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Belum ada pendaftaran" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Jelajahi berbagai kegiatan kampus dan daftarkan diri Anda.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lihat katalog" })).toHaveAttribute(
      "href",
      "/student/katalog",
    );
  });

  it("menyembunyikan ikon dekoratif dari pembaca layar", () => {
    const { container } = render(
      <EmptyState icon={<Inbox />} title="Kosong" />,
    );

    expect(container.querySelector("span[aria-hidden='true']")).not.toBeNull();
  });
});
