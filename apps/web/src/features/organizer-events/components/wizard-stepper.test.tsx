// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WizardStepper } from "./wizard-stepper";

describe("WizardStepper (P-13)", () => {
  it("menandai langkah aktif, selesai, dan bergalat", () => {
    render(
      <WizardStepper
        current={2}
        errorSteps={new Set([3])}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /Langkah 2/ })).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(
      screen.getByRole("button", { name: /Langkah 3/ }).textContent,
    ).toContain("memiliki kesalahan");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("memilih langkah saat tombol diklik", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<WizardStepper current={1} onSelect={onSelect} />);

    await user.click(screen.getByRole("button", { name: /Langkah 4/ }));

    expect(onSelect).toHaveBeenCalledWith(4);
  });
});
