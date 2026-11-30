// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WizardStepper } from "./wizard-stepper";

describe("WizardStepper (P-13)", () => {
  it("menandai langkah aktif, selesai, dan bergalat (grid variant)", () => {
    render(
      <WizardStepper
        current={2}
        errorSteps={new Set([3])}
        onSelect={vi.fn()}
        variant="grid"
      />,
    );

    // Grid variant: each step is a button with aria-label "Buka langkah X: Label"
    const step2 = screen.getByRole("button", { name: /Buka langkah 2/ });
    // Active step has bg-primary-container on the indicator div
    expect(step2).toContainHTML("bg-primary-container");

    // Error step has sr-only text "memiliki kesalahan" - check via getByText
    expect(screen.getByText("memiliki kesalahan")).toBeInTheDocument();

    // All 4 steps are buttons
    expect(screen.getAllByRole("button")).toHaveLength(4);
  });

  it("menampilkan variant horizontal dengan connector", () => {
    render(
      <WizardStepper
        current={2}
        errorSteps={new Set([3])}
        onSelect={vi.fn()}
        variant="horizontal"
      />,
    );

    // Horizontal variant: nav with ol > li
    const nav = screen.getByRole("navigation", { name: "Tahapan Pembuatan Acara" });
    expect(nav).toBeInTheDocument();

    // Steps rendered as list items with text (now buttons)
    expect(screen.getByText("Langkah 1")).toBeInTheDocument();
    expect(screen.getByText("Informasi")).toBeInTheDocument();
    expect(screen.getByText("Langkah 2")).toBeInTheDocument();
    expect(screen.getByText("Jadwal dan Kuota Kegiatan")).toBeInTheDocument();
    expect(screen.getByText("Langkah 3")).toBeInTheDocument();
    expect(screen.getByText("Formulir Pendaftaran Tambahan")).toBeInTheDocument();
    expect(screen.getByText("Langkah 4")).toBeInTheDocument();
    expect(screen.getByText("Tinjau dan Terbitkan")).toBeInTheDocument();

    // Connector lines between steps are li with aria-hidden
    const connectors = screen.getAllByRole("listitem", { hidden: true });
    // There are 3 connectors between 4 steps (but they're also listitems)
    expect(connectors.length).toBeGreaterThanOrEqual(3);

    // Step 3 has error - sr-only text
    expect(screen.getByText("memiliki kesalahan")).toBeInTheDocument();
  });

  it("horizontal variant: langkah aktif memiliki aria-current=step", () => {
    render(
      <WizardStepper
        current={2}
        onSelect={vi.fn()}
        variant="horizontal"
      />,
    );

    // The active step's li has aria-current="step"
    const step2Li = screen.getByText("Langkah 2").closest("li");
    expect(step2Li).toHaveAttribute("aria-current", "step");

    // Completed step (1) shows check icon
    const step1Li = screen.getByText("Langkah 1").closest("li");
    expect(step1Li).toContainHTML("svg"); // Check icon

    // Future steps (3, 4) show step numbers
    const step3Li = screen.getByText("Langkah 3").closest("li");
    expect(step3Li).toHaveTextContent("3");
  });

  it("grid variant: langkah selesai menampilkan check icon", () => {
    render(
      <WizardStepper
        current={3}
        onSelect={vi.fn()}
        variant="grid"
      />,
    );

    // Step 1 and 2 are completed - use aria-label to find buttons
    const step1 = screen.getByRole("button", { name: /Buka langkah 1/ });
    expect(step1).toContainHTML("lucide lucide-check");

    const step2 = screen.getByRole("button", { name: /Buka langkah 2/ });
    expect(step2).toContainHTML("lucide lucide-check");

    // Step 3 is active
    const step3 = screen.getByRole("button", { name: /Buka langkah 3/ });
    expect(step3).toContainHTML("bg-primary-container");

    // Step 4 is future
    const step4 = screen.getByRole("button", { name: /Buka langkah 4/ });
    expect(step4).toHaveTextContent("4");
  });

  it("memanggil onSelect saat step diklik (horizontal)", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();

    render(
      <WizardStepper
        current={1}
        onSelect={onSelect}
        variant="horizontal"
      />,
    );

    await user.click(screen.getByRole("button", { name: /Buka langkah 2/ }));
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it("memanggil onSelect saat step diklik (grid)", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();

    render(
      <WizardStepper
        current={1}
        onSelect={onSelect}
        variant="grid"
      />,
    );

    await user.click(screen.getByRole("button", { name: /Buka langkah 3/ }));
    expect(onSelect).toHaveBeenCalledWith(3);
  });
});