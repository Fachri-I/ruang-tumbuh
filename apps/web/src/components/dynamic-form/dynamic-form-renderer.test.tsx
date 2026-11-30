// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { DynamicFormField } from "@ruang-tumbuh/shared";
import {
  DynamicFormRenderer,
  emptyDynamicFormValues,
  toDynamicFormResponses,
  type DynamicFormValues,
} from "./dynamic-form-renderer";

const FIELDS: DynamicFormField[] = [
  {
    field: "nama_kegiatan",
    label: "Nama kegiatan",
    type: "text",
    required: true,
    options: null,
  },
  {
    field: "motivasi",
    label: "Alasan mengikuti",
    type: "textarea",
    required: false,
    options: null,
  },
  {
    field: "jumlah_tim",
    label: "Jumlah anggota tim",
    type: "number",
    required: false,
    options: null,
  },
  {
    field: "ukuran_kaos",
    label: "Ukuran kaos",
    type: "dropdown",
    required: false,
    options: ["S", "M", "L"],
  },
  {
    field: "bersedia_hadir",
    label: "Bersedia hadir tepat waktu",
    type: "checkbox",
    required: true,
    options: null,
  },
];

describe("DynamicFormRenderer", () => {
  it("merender lima jenis field dengan label terhubung", () => {
    render(
      <DynamicFormRenderer
        fields={FIELDS}
        values={emptyDynamicFormValues(FIELDS)}
        onChange={() => {}}
      />,
    );

    expect(screen.getByLabelText(/Nama kegiatan/)).toHaveAttribute(
      "type",
      "text",
    );
    expect(screen.getByLabelText("Alasan mengikuti")).toHaveProperty(
      "tagName",
      "TEXTAREA",
    );
    expect(screen.getByLabelText("Jumlah anggota tim")).toHaveAttribute(
      "type",
      "number",
    );
    expect(screen.getByLabelText("Ukuran kaos")).toHaveProperty(
      "tagName",
      "SELECT",
    );
    expect(
      screen.getByRole("checkbox", { name: /Bersedia hadir tepat waktu/ }),
    ).toBeInTheDocument();

    expect(screen.getByRole("option", { name: "Pilih…" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "M" })).toBeInTheDocument();
  });

  it("meneruskan perubahan nilai ke pemanggil", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <DynamicFormRenderer
        fields={FIELDS}
        values={emptyDynamicFormValues(FIELDS)}
        onChange={onChange}
      />,
    );

    await user.type(screen.getByLabelText(/Nama kegiatan/), "A");
    expect(onChange).toHaveBeenCalledWith("nama_kegiatan", "A");

    await user.selectOptions(screen.getByLabelText("Ukuran kaos"), "L");
    expect(onChange).toHaveBeenCalledWith("ukuran_kaos", "L");

    await user.click(
      screen.getByRole("checkbox", { name: /Bersedia hadir tepat waktu/ }),
    );
    expect(onChange).toHaveBeenCalledWith("bersedia_hadir", true);
  });

  it("menampilkan galat dengan aria-invalid dan aria-describedby", () => {
    render(
      <DynamicFormRenderer
        fields={FIELDS}
        values={emptyDynamicFormValues(FIELDS)}
        errors={{ nama_kegiatan: "Wajib diisi" }}
        onChange={() => {}}
      />,
    );

    const input = screen.getByLabelText(/Nama kegiatan/);

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute(
      "aria-describedby",
      "registration-nama_kegiatan-0-error",
    );
    expect(screen.getByText("Wajib diisi")).toHaveAttribute(
      "id",
      "registration-nama_kegiatan-0-error",
    );
  });

  it("menampilkan penghitung karakter textarea dekat batas 2.000", () => {
    const values: DynamicFormValues = {
      ...emptyDynamicFormValues(FIELDS),
      motivasi: "a".repeat(1850),
    };

    render(
      <DynamicFormRenderer
        fields={FIELDS}
        values={values}
        onChange={() => {}}
      />,
    );

    expect(screen.getByText("1.850 / 2.000 karakter")).toBeInTheDocument();
    expect(screen.getByLabelText("Alasan mengikuti")).toHaveAttribute(
      "aria-describedby",
      "registration-motivasi-1-counter",
    );
  });

  it("menonaktifkan seluruh kontrol saat disabled", () => {
    render(
      <DynamicFormRenderer
        fields={FIELDS}
        values={emptyDynamicFormValues(FIELDS)}
        onChange={() => {}}
        disabled
      />,
    );

    for (const control of screen.getAllByRole("textbox")) {
      expect(control).toBeDisabled();
    }

    expect(screen.getByLabelText("Ukuran kaos")).toBeDisabled();
    expect(screen.getByRole("checkbox")).toBeDisabled();
  });
});

describe("toDynamicFormResponses", () => {
  it("mengubah teks kosong menjadi null dan angka menjadi number", () => {
    expect(
      toDynamicFormResponses(FIELDS, {
        nama_kegiatan: "Panitia PKKMB",
        motivasi: "",
        jumlah_tim: "12",
        ukuran_kaos: "M",
        bersedia_hadir: true,
      }),
    ).toEqual({
      nama_kegiatan: "Panitia PKKMB",
      motivasi: null,
      jumlah_tim: 12,
      ukuran_kaos: "M",
      bersedia_hadir: true,
    });
  });

  it("angka kosong menjadi null dan bukan NaN", () => {
    expect(
      toDynamicFormResponses(FIELDS, {
        ...emptyDynamicFormValues(FIELDS),
        jumlah_tim: "   ",
      }).jumlah_tim,
    ).toBeNull();
  });
});
