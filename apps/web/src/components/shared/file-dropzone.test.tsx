// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  FileDropzone,
  formatFileSize,
  type FileDropzoneProps,
  type UploadItem,
} from "./file-dropzone";

const MAX_BYTES = 5 * 1024 * 1024;

function makeFile(name: string, type: string, size: number): File {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });

  return file;
}

function Harness(props: Omit<FileDropzoneProps, "value" | "onChange">) {
  const [items, setItems] = useState<UploadItem[]>([]);

  return <FileDropzone {...props} value={items} onChange={setItems} />;
}

function changeFiles(input: HTMLInputElement, files: File[]) {
  Object.defineProperty(input, "files", {
    configurable: true,
    value: files,
  });
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("formatFileSize", () => {
  it("memformat ukuran berkas dengan satuan yang sesuai", () => {
    expect(formatFileSize(5 * 1024 * 1024)).toBe("5 MB");
    expect(formatFileSize(1536)).toBe("1,5 KB");
    expect(formatFileSize(0)).toBe("0 KB");
  });
});

describe("FileDropzone", () => {
  it("menambahkan berkas yang lolos validasi", () => {
    render(
      <Harness
        accept={["application/pdf"]}
        maxBytes={MAX_BYTES}
        maxFiles={5}
      />,
    );

    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]');

    expect(input).not.toBeNull();
    changeFiles(input!, [makeFile("sk.pdf", "application/pdf", 1024)]);

    expect(screen.getByText("sk.pdf")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Hapus sk.pdf" }),
    ).toBeInTheDocument();
  });

  it("menolak berkas dengan tipe di luar daftar", () => {
    render(
      <Harness
        accept={["application/pdf"]}
        maxBytes={MAX_BYTES}
        maxFiles={5}
      />,
    );

    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]');

    changeFiles(input!, [makeFile("gambar.png", "image/png", 1024)]);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "format berkas tidak didukung",
    );
    expect(screen.queryByText("gambar.png")).not.toBeInTheDocument();
  });

  it("menolak berkas yang melebihi batas ukuran", () => {
    render(
      <Harness
        accept={["application/pdf"]}
        maxBytes={MAX_BYTES}
        maxFiles={5}
      />,
    );

    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]');

    changeFiles(input!, [
      makeFile("besar.pdf", "application/pdf", MAX_BYTES + 1),
    ]);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "melebihi 5 MB. Kompres berkas atau pilih berkas lain.",
    );
  });

  it("membatasi jumlah berkas sesuai maxFiles", () => {
    render(
      <Harness
        accept={["application/pdf"]}
        maxBytes={MAX_BYTES}
        maxFiles={1}
      />,
    );

    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]');

    changeFiles(input!, [
      makeFile("a.pdf", "application/pdf", 1024),
      makeFile("b.pdf", "application/pdf", 1024),
    ]);

    expect(screen.getByText("a.pdf")).toBeInTheDocument();
    expect(screen.queryByText("b.pdf")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Maksimal 1 berkas");
  });

  it("menghapus berkas dari daftar", async () => {
    const user = userEvent.setup();

    render(
      <Harness
        accept={["application/pdf"]}
        maxBytes={MAX_BYTES}
        maxFiles={5}
      />,
    );

    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]');

    changeFiles(input!, [makeFile("sk.pdf", "application/pdf", 1024)]);
    await user.click(screen.getByRole("button", { name: "Hapus sk.pdf" }));

    expect(screen.queryByText("sk.pdf")).not.toBeInTheDocument();
  });

  it("membuka pemilih berkas lewat keyboard", async () => {
    const user = userEvent.setup();
    const clickSpy = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => {});

    render(
      <Harness
        accept={["application/pdf"]}
        maxBytes={MAX_BYTES}
        maxFiles={5}
      />,
    );

    const zone = screen.getByRole("button", {
      name: "Pilih berkas atau seret ke sini",
    });

    zone.focus();
    await user.keyboard("{Enter}");

    expect(clickSpy).toHaveBeenCalled();
  });

  it("menampilkan progres unggah pada berkas yang sedang diunggah", () => {
    render(
      <FileDropzone
        accept={["application/pdf"]}
        maxBytes={MAX_BYTES}
        maxFiles={5}
        value={[
          {
            id: "1",
            file: makeFile("sk.pdf", "application/pdf", 1024),
            name: "sk.pdf",
            size: 1024,
            progress: 40,
            status: "uploading",
          },
        ]}
        onChange={() => {}}
      />,
    );

    expect(
      screen.getByRole("progressbar", { name: "Mengunggah sk.pdf" }),
    ).toHaveAttribute("aria-valuenow", "40");
  });
});
