// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SignupTabs } from "./signup-tabs";

describe("SignupTabs", () => {
  it("menandai tab aktif dan menghubungkannya ke panel", () => {
    render(<SignupTabs value="student" onChange={() => {}} />);

    const student = screen.getByRole("tab", { name: "Saya mahasiswa" });

    expect(student).toHaveAttribute("aria-selected", "true");
    expect(student).toHaveAttribute("aria-controls", "signup-panel-student");
    expect(
      screen.getByRole("tab", { name: "Saya penyelenggara" }),
    ).toHaveAttribute("aria-selected", "false");
  });

  it("memanggil onChange saat tab diklik", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<SignupTabs value="student" onChange={onChange} />);
    await user.click(screen.getByRole("tab", { name: "Saya penyelenggara" }));

    expect(onChange).toHaveBeenCalledWith("organizer");
  });

  it("memakai roving tabindex", () => {
    render(<SignupTabs value="organizer" onChange={() => {}} />);

    expect(
      screen.getByRole("tab", { name: "Saya penyelenggara" }),
    ).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Saya mahasiswa" })).toHaveAttribute(
      "tabindex",
      "-1",
    );
  });

  it("memindahkan pilihan dengan panah dan Home/End", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { rerender } = render(
      <SignupTabs value="student" onChange={onChange} />,
    );

    screen.getByRole("tab", { name: "Saya mahasiswa" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith("organizer");

    rerender(<SignupTabs value="organizer" onChange={onChange} />);
    await user.keyboard("{Home}");
    expect(onChange).toHaveBeenLastCalledWith("student");

    await user.keyboard("{End}");
    expect(onChange).toHaveBeenLastCalledWith("organizer");
  });
});
