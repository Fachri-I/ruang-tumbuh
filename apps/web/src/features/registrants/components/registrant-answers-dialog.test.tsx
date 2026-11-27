// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DynamicFormField } from "@ruang-tumbuh/shared";
import { describe, expect, it, vi } from "vitest";
import { registrantFixture } from "@/mocks/fixtures";
import {
  RegistrantAnswersDialog,
  formatRegistrantAnswer,
} from "./registrant-answers-dialog";

const schema: DynamicFormField[] = [
  {
    field: "motivasi",
    label: "Alasan mengikuti",
    type: "textarea",
    required: true,
    options: null,
  },
  {
    field: "kaos",
    label: "Ukuran kaos",
    type: "dropdown",
    required: false,
    options: ["S", "M", "L"],
  },
  {
    field: "setuju",
    label: "Bersedia mengikuti seluruh rangkaian",
    type: "checkbox",
    required: true,
    options: null,
  },
];

const registrant = registrantFixture({
  dynamicFormResponses: {
    motivasi: "Ingin memperdalam wawasan karier teknologi.",
    setuju: true,
  },
  decisionNote: "Catatan internal penyelenggara.",
});

describe("formatRegistrantAnswer", () => {
  it("memformat jawaban menurut tipe field", () => {
    expect(formatRegistrantAnswer(undefined, "text")).toBe("Tidak dijawab");
    expect(formatRegistrantAnswer(null, "text")).toBe("Tidak dijawab");
    expect(formatRegistrantAnswer("", "text")).toBe("Tidak dijawab");
    expect(formatRegistrantAnswer(true, "checkbox")).toBe("Ya");
    expect(formatRegistrantAnswer(false, "checkbox")).toBe("Tidak");
    expect(formatRegistrantAnswer(42, "number")).toBe("42");
  });
});

describe("RegistrantAnswersDialog (P-14)", () => {
  it("menampilkan jawaban sesuai urutan skema dan menandai yang kosong", async () => {
    render(
      <RegistrantAnswersDialog
        registrant={registrant}
        schema={schema}
        requiresSelection
        onClose={vi.fn()}
      />,
    );

    expect(
      await screen.findByRole("heading", { name: "Jawaban pendaftar" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ahmad Dahlan")).toBeInTheDocument();
    expect(screen.getByText("Alasan mengikuti")).toBeInTheDocument();
    expect(
      screen.getByText("Ingin memperdalam wawasan karier teknologi."),
    ).toBeInTheDocument();
    expect(screen.getByText("Ukuran kaos")).toBeInTheDocument();
    expect(screen.getByText("Tidak dijawab")).toBeInTheDocument();
    expect(screen.getByText("Ya")).toBeInTheDocument();
    expect(
      screen.getByText("Catatan internal penyelenggara."),
    ).toBeInTheDocument();
  });

  it("menjelaskan acara tanpa pertanyaan tambahan", async () => {
    render(
      <RegistrantAnswersDialog
        registrant={registrant}
        schema={[]}
        requiresSelection={false}
        onClose={vi.fn()}
      />,
    );

    expect(
      await screen.findByText("Acara ini tidak meminta jawaban tambahan."),
    ).toBeInTheDocument();
  });

  it("menutup dialog lewat tombol Tutup", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <RegistrantAnswersDialog
        registrant={registrant}
        schema={schema}
        requiresSelection
        onClose={onClose}
      />,
    );

    await user.click(await screen.findByRole("button", { name: "Tutup" }));

    expect(onClose).toHaveBeenCalled();
  });

  it("tidak merender isi saat tidak ada pendaftar", () => {
    render(
      <RegistrantAnswersDialog
        registrant={null}
        schema={schema}
        requiresSelection
        onClose={vi.fn()}
      />,
    );

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
