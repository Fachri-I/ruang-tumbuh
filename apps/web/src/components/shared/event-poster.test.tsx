// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EventPoster } from "./event-poster";

describe("EventPoster", () => {
  it("menampilkan gambar poster asli kategori saat posterUrl kosong", () => {
    render(
      <EventPoster
        category="WORKSHOP"
        posterUrl={null}
        title="Workshop Desain"
      />,
    );

    const img = screen.getByRole("img", { name: "Poster Workshop Desain" });
    expect(img).toHaveAttribute("src", "/images/posters/workshop.jpg");
  });

  it("beralih ke gambar poster asli kategori saat posterUrl gagal dimuat", () => {
    render(
      <EventPoster
        category="SEMINAR"
        posterUrl="/api/mock-storage/posters/hilang.jpg"
        title="Seminar Nasional"
      />,
    );

    const img = screen.getByRole("img", { name: "Poster Seminar Nasional" });
    expect(img).toHaveAttribute("src", "/api/mock-storage/posters/hilang.jpg");

    fireEvent.error(img);
    expect(img).toHaveAttribute("src", "/images/posters/seminar.jpg");
  });

  it("langsung memperbaiki gambar yang gagal sebelum hydration saat refresh (complete=true, naturalWidth=0)", () => {
    const completeSpy = vi
      .spyOn(HTMLImageElement.prototype, "complete", "get")
      .mockReturnValue(true);
    const widthSpy = vi
      .spyOn(HTMLImageElement.prototype, "naturalWidth", "get")
      .mockReturnValue(0);

    try {
      render(
        <EventPoster
          category="KEPANITIAAN"
          posterUrl="/api/mock-storage/posters/rusak.jpg"
          title="Open Recruitment"
        />,
      );

      const img = screen.getByRole("img", {
        name: "Poster Open Recruitment",
      });
      expect(img).toHaveAttribute("src", "/images/posters/kepanitiaan.jpg");
    } finally {
      completeSpy.mockRestore();
      widthSpy.mockRestore();
    }
  });
});
