// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PosterField } from "./poster-field";

const uploadFileMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/upload/upload-file", () => ({
  uploadFile: uploadFileMock,
}));

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));

function renderField(props: Partial<Parameters<typeof PosterField>[0]> = {}) {
  const onChange = vi.fn();

  const view = render(
    <PosterField
      posterKey={null}
      posterUrl={null}
      category="SEMINAR"
      onChange={onChange}
      {...props}
    />,
  );

  return { ...view, onChange };
}

function fileInput(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>("input[type='file']");

  if (!input) throw new Error("input berkas tidak ditemukan");

  return input;
}

describe("PosterField (P-13)", () => {
  it("mengunggah poster lewat A-22 lalu menyimpan objectKey", async () => {
    const user = userEvent.setup();
    uploadFileMock.mockImplementation(
      async (
        _purpose: string,
        _file: File,
        onProgress?: (percent: number) => void,
      ) => {
        onProgress?.(50);
        return { objectKey: "posters/org/1.jpg" };
      },
    );

    const { container, onChange } = renderField();
    const file = new File(["poster"], "poster.jpg", { type: "image/jpeg" });

    await user.upload(fileInput(container), file);

    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith("posters/org/1.jpg", expect.any(String)),
    );
    expect(uploadFileMock).toHaveBeenCalledWith(
      "POSTER",
      file,
      expect.any(Function),
    );
    expect(screen.getByText("Berhasil diunggah")).toBeInTheDocument();
  });

  it("menampilkan galat unggah tanpa menyimpan poster", async () => {
    const user = userEvent.setup();
    uploadFileMock.mockRejectedValue(new Error("UPLOAD_FAILED"));

    const { container, onChange } = renderField();
    await user.upload(
      fileInput(container),
      new File(["poster"], "poster.png", { type: "image/png" }),
    );

    expect(
      await screen.findByText("Poster gagal diunggah. Coba lagi."),
    ).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("menghapus poster yang sudah tersimpan", async () => {
    const user = userEvent.setup();
    const { onChange } = renderField({
      posterKey: "posters/org/1.jpg",
      posterUrl: "https://cdn.test/posters/org/1.jpg",
    });

    expect(screen.getByAltText("Poster Pratinjau poster")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hapus poster" }));

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("menonaktifkan unggahan pada acara hanya baca", () => {
    const { container } = renderField({ disabled: true });

    expect(fileInput(container)).toBeDisabled();
  });
});
