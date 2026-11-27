// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownContent } from "./markdown-content";

describe("MarkdownContent", () => {
  it("merender Markdown dasar", () => {
    render(<MarkdownContent source={"**tebal** dan _miring_"} />);

    expect(screen.getByText("tebal").tagName).toBe("STRONG");
    expect(screen.getByText("miring").tagName).toBe("EM");
  });

  it("merender daftar dan judul", () => {
    render(
      <MarkdownContent source={"## Agenda\n\n- Studi kasus\n- Tanya jawab"} />,
    );

    expect(
      screen.getByRole("heading", { level: 2, name: "Agenda" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Studi kasus")).toBeInTheDocument();
  });

  it("membuang HTML mentah dan skrip (S-15)", () => {
    const { container } = render(
      <MarkdownContent
        source={
          '<script>alert("xss")</script>\n\n<img src="x" onerror="alert(1)" />'
        }
      />,
    );

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.innerHTML).not.toContain("onerror");
  });

  it("menghapus tautan javascript: saat sanitasi", () => {
    const { container } = render(
      <MarkdownContent source={"[klik](javascript:alert(1))"} />,
    );

    const link = container.querySelector("a");

    expect(link?.getAttribute("href") ?? "").not.toContain("javascript:");
  });

  it("menambahkan rel noopener noreferrer pada tautan eksternal", () => {
    render(
      <MarkdownContent source={"[Contoh](https://example.com/halaman)"} />,
    );

    const link = screen.getByRole("link", { name: "Contoh" });

    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("tidak membuka tautan internal di tab baru", () => {
    render(<MarkdownContent source={"[Katalog](/events)"} />);

    const link = screen.getByRole("link", { name: "Katalog" });

    expect(link).toHaveAttribute("href", "/events");
    expect(link).not.toHaveAttribute("target");
  });
});
