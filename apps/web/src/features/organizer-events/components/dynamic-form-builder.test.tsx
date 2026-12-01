// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { DynamicFormField } from "@ruang-tumbuh/shared";
import { DynamicFormBuilder } from "./dynamic-form-builder";

function Harness({
  initial = [],
  locked = false,
  onChange,
}: {
  initial?: DynamicFormField[];
  locked?: boolean;
  onChange?: (fields: DynamicFormField[]) => void;
}) {
  const [value, setValue] = useState<DynamicFormField[]>(initial);

  return (
    <DynamicFormBuilder
      value={value}
      locked={locked}
      onChange={(fields) => {
        setValue(fields);
        onChange?.(fields);
      }}
    />
  );
}

const ALASAN: DynamicFormField = {
  field: "alasan",
  label: "Alasan bergabung",
  type: "textarea",
  required: true,
  options: null,
};

const PERANGKAT: DynamicFormField = {
  field: "perangkat",
  label: "Perangkat",
  type: "text",
  required: false,
  options: null,
};

async function addQuestion(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Tambah pertanyaan" }));
}

describe("DynamicFormBuilder (P-13, F-10)", () => {
  it("menampilkan peringatan data sensitif dan keadaan kosong", () => {
    render(<Harness />);

    expect(
      screen.getByText("Hindari meminta data sensitif"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Belum ada pertanyaan tambahan/),
    ).toBeInTheDocument();
    expect(screen.getByText(/dari 10 pertanyaan/)).toHaveTextContent(
      "0 dari 10 pertanyaan",
    );
  });

  it("menambah pertanyaan dengan kunci otomatis", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<Harness onChange={onChange} />);
    await addQuestion(user);

    await user.type(screen.getByLabelText("Label"), "Alasan bergabung");
    await user.selectOptions(screen.getByLabelText("Tipe"), "textarea");
    await user.click(screen.getByLabelText("Wajib diisi"));
    await user.click(screen.getByRole("button", { name: "Simpan pertanyaan" }));

    expect(onChange).toHaveBeenCalledWith([
      {
        field: "pertanyaan_1",
        label: "Alasan bergabung",
        type: "textarea",
        required: true,
        options: null,
      },
    ]);
    expect(screen.getByText("Alasan bergabung")).toBeInTheDocument();
    expect(screen.getByText(/dari 10 pertanyaan/)).toHaveTextContent(
      "1 dari 10 pertanyaan",
    );
  });

  it("menolak label kosong", async () => {
    const user = userEvent.setup();

    render(<Harness />);
    await addQuestion(user);
    await user.click(screen.getByRole("button", { name: "Simpan pertanyaan" }));

    expect(
      screen.getByText("Label pertanyaan wajib diisi."),
    ).toBeInTheDocument();
    expect(screen.getByText(/dari 10 pertanyaan/)).toHaveTextContent(
      "0 dari 10 pertanyaan",
    );
  });

  it("memvalidasi opsi dropdown minimal dua dan unik", async () => {
    const user = userEvent.setup();

    render(<Harness />);
    await addQuestion(user);
    await user.type(screen.getByLabelText("Label"), "Ukuran kaos");
    await user.selectOptions(screen.getByLabelText("Tipe"), "dropdown");

    await user.click(screen.getByRole("button", { name: "Simpan pertanyaan" }));
    expect(
      screen.getByText("Pilihan wajib memiliki minimal 2 opsi."),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Opsi (satu per baris)"), "M");
    await user.click(screen.getByRole("button", { name: "Simpan pertanyaan" }));
    expect(
      screen.getByText("Pilihan wajib memiliki minimal 2 opsi."),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Opsi (satu per baris)"));
    await user.type(
      screen.getByLabelText("Opsi (satu per baris)"),
      "M{enter}M",
    );
    await user.click(screen.getByRole("button", { name: "Simpan pertanyaan" }));
    expect(screen.getByText("Opsi pilihan harus unik.")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Opsi (satu per baris)"));
    await user.type(
      screen.getByLabelText("Opsi (satu per baris)"),
      "M{enter}L",
    );
    await user.click(screen.getByRole("button", { name: "Simpan pertanyaan" }));

    expect(screen.getByText("Ukuran kaos")).toBeInTheDocument();
  });

  it("mengubah pertanyaan yang sudah ada", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<Harness initial={[ALASAN]} onChange={onChange} />);
    await user.click(
      screen.getByRole("button", { name: "Ubah pertanyaan Alasan bergabung" }),
    );

    const label = screen.getByLabelText("Label");
    await user.clear(label);
    await user.type(label, "Motivasi");
    await user.click(screen.getByRole("button", { name: "Simpan pertanyaan" }));

    expect(onChange).toHaveBeenCalledWith([{ ...ALASAN, label: "Motivasi" }]);
    expect(screen.getByText("Motivasi")).toBeInTheDocument();
  });

  it("mengurutkan lewat tombol Naik dan Turun", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<Harness initial={[ALASAN, PERANGKAT]} onChange={onChange} />);

    await user.click(
      screen.getByRole("button", {
        name: "Turunkan pertanyaan Alasan bergabung",
      }),
    );

    const list = screen.getByRole("list", { name: "Pertanyaan pendaftaran" });
    const items = within(list)
      .getAllByRole("listitem")
      .map((item) => item.textContent);

    expect(items[0]).toContain("Perangkat");
    expect(items[1]).toContain("Alasan bergabung");
    expect(
      screen.getByRole("button", { name: "Naikkan pertanyaan Perangkat" }),
    ).toBeDisabled();

    await user.click(
      screen.getByRole("button", {
        name: "Naikkan pertanyaan Alasan bergabung",
      }),
    );
    expect(
      screen.getByRole("button", {
        name: "Naikkan pertanyaan Alasan bergabung",
      }),
    ).toBeDisabled();
  });

  it("menghapus pertanyaan", async () => {
    const user = userEvent.setup();

    render(<Harness initial={[ALASAN]} />);
    await user.click(
      screen.getByRole("button", { name: "Hapus pertanyaan Alasan bergabung" }),
    );

    expect(
      screen.getByText(/Belum ada pertanyaan tambahan/),
    ).toBeInTheDocument();
  });

  it("membatalkan editor tanpa mengubah daftar", async () => {
    const user = userEvent.setup();

    render(<Harness />);
    await addQuestion(user);
    await user.click(screen.getByRole("button", { name: "Batal" }));

    expect(screen.queryByLabelText("Label")).not.toBeInTheDocument();
    expect(screen.getByText(/dari 10 pertanyaan/)).toHaveTextContent(
      "0 dari 10 pertanyaan",
    );
  });

  it("terkunci saat acara terbit dan sudah ada pendaftar (D-11)", () => {
    render(<Harness initial={[ALASAN]} locked />);

    expect(screen.getByText("Formulir terkunci")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Tambah pertanyaan" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "Ubah pertanyaan Alasan bergabung",
      }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Alasan bergabung")).toBeInTheDocument();
  });

  it("membatasi maksimal 10 pertanyaan", () => {
    const fields = Array.from({ length: 10 }, (_, index) => ({
      field: `pertanyaan_${index + 1}`,
      label: `Pertanyaan ${index + 1}`,
      type: "text" as const,
      required: false,
      options: null,
    }));

    render(<Harness initial={fields} />);

    expect(screen.getByText(/dari 10 pertanyaan/)).toHaveTextContent(
      "10 dari 10 pertanyaan",
    );
    expect(
      screen.getByRole("button", { name: "Tambah pertanyaan" }),
    ).toBeDisabled();
  });

  it("menjamin kunci pertanyaan selalu unik meski setelah menghapus dan menambah ulang", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Harness
        initial={[
          {
            field: "pertanyaan_2",
            label: "Pertanyaan Kedua",
            type: "text",
            required: false,
            options: null,
          },
        ]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Tambah pertanyaan" }));
    await user.type(screen.getByLabelText("Label"), "Pertanyaan Baru");
    await user.click(screen.getByLabelText("Wajib diisi"));
    await user.click(screen.getByRole("button", { name: "Simpan pertanyaan" }));

    const output = onChange.mock.calls.at(-1)?.[0] as DynamicFormField[];
    expect(output).toHaveLength(2);
    expect(new Set(output.map((f) => f.field)).size).toBe(2);
    expect(output[1]?.field).toBe("pertanyaan_3");
    expect(output[1]?.required).toBe(true);
  });
});
