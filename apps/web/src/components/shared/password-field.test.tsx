// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PasswordField, metPasswordCriteria } from "./password-field";

describe("metPasswordCriteria", () => {
  it("menandai seluruh kriteria saat kata sandi memenuhi kebijakan", () => {
    expect(metPasswordCriteria("Rahasia#2026")).toEqual({
      length: true,
      uppercase: true,
      number: true,
      symbol: true,
    });
  });

  it("menandai kriteria yang belum terpenuhi", () => {
    expect(metPasswordCriteria("rahasiaku")).toEqual({
      length: true,
      uppercase: false,
      number: false,
      symbol: false,
    });
    expect(metPasswordCriteria("R#1").length).toBe(false);
  });
});

describe("PasswordField", () => {
  it("menghubungkan label dan input lewat for/id", () => {
    render(<PasswordField name="password" label="Kata sandi" />);

    expect(screen.getByLabelText("Kata sandi")).toHaveAttribute(
      "type",
      "password",
    );
  });

  it("menampilkan ikon mata dengan aria-label dan mengganti tipe input", async () => {
    const user = userEvent.setup();

    render(<PasswordField name="password" label="Kata sandi" />);

    const input = screen.getByLabelText("Kata sandi");
    const toggle = screen.getByRole("button", {
      name: "Tampilkan kata sandi",
    });

    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);

    expect(input).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "Sembunyikan kata sandi" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("menyalakan kriteria saat pengguna mengetik", async () => {
    const user = userEvent.setup();

    render(<PasswordField name="password" label="Kata sandi" showCriteria />);

    const input = screen.getByLabelText("Kata sandi");

    await user.type(input, "Rahasia#2026");

    expect(screen.getAllByText("(terpenuhi)")).toHaveLength(4);
  });

  it("menghubungkan pesan galat lewat aria-describedby dan aria-invalid", () => {
    render(
      <PasswordField
        name="password"
        label="Kata sandi"
        error="Kata sandi minimal 8 karakter"
      />,
    );

    const input = screen.getByLabelText("Kata sandi");
    const describedBy = input.getAttribute("aria-describedby");

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy ?? "")).toHaveTextContent(
      "Kata sandi minimal 8 karakter",
    );
  });

  it("memakai input terkontrol saat value diberikan", () => {
    render(
      <PasswordField
        name="password"
        label="Kata sandi"
        value="Rahasia#2026"
        onChange={() => {}}
      />,
    );

    expect(screen.getByLabelText("Kata sandi")).toHaveValue("Rahasia#2026");
  });
});
