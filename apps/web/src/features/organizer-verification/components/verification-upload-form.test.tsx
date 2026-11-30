// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { ORGANIZER_VERIFICATION } from "@/mocks/fixtures";
import { resetMockVerification, seedMockVerification } from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { VerificationUploadForm } from "./verification-upload-form";

const API = "*/api/v1";

const uploadFileMock = vi.hoisted(() => vi.fn());

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();

  return { ...actual, uploadFile: uploadFileMock };
});

function renderForm() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(
    <VerificationUploadForm limits={ORGANIZER_VERIFICATION.limits} />,
    { wrapper: Wrapper },
  );
}

function pdfFile(name = "sk-kepengurusan.pdf") {
  return new File(["%PDF-1.4 dokumen"], name, { type: "application/pdf" });
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

beforeEach(() => {
  uploadFileMock.mockReset();
  resetMockVerification();
  seedMockVerification({
    verificationState: "NOT_SUBMITTED",
    canSubmit: true,
    current: null,
    history: [],
  });
});

afterEach(() => {
  server.resetHandlers();
  resetMockVerification();
});

afterAll(() => {
  server.close();
});

describe("VerificationUploadForm", () => {
  it("menahan kirim sampai seluruh berkas selesai diunggah", async () => {
    const user = userEvent.setup();
    let resolveUpload: (value: { objectKey: string }) => void = () => {};

    uploadFileMock.mockImplementation(
      (
        _file: File,
        _purpose: string,
        onProgress?: (percent: number) => void,
      ) => {
        onProgress?.(40);

        return new Promise<{ objectKey: string }>((resolve) => {
          resolveUpload = resolve;
        });
      },
    );

    // Override POST handler to accept submission
    server.use(
      http.post(`${API}/organizer/verification`, () =>
        HttpResponse.json({
          data: {
            verificationState: "PENDING",
            canSubmit: false,
            current: {
              id: "new-submission-id",
              status: "PENDING",
              documents: ["legal-documents/org/sk.pdf"],
              submittedAt: new Date().toISOString(),
              notes: null,
              reviewedAt: null,
            },
            history: [],
            limits: ORGANIZER_VERIFICATION.limits,
          },
        }),
      ),
    );

    renderForm();

    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    await user.upload(input, pdfFile());

    await waitFor(() => expect(uploadFileMock).toHaveBeenCalledTimes(1));
    expect(uploadFileMock).toHaveBeenCalledWith(
      expect.any(File),
      "VERIFICATION_DOCUMENT",
      expect.any(Function),
    );
    expect(
      screen.getByRole("button", { name: "Kirim dokumen" }),
    ).toBeDisabled();
    expect(
      screen.getByText("Menunggu semua berkas selesai diunggah…"),
    ).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "40",
    );

    resolveUpload({ objectKey: "legal-documents/org/sk.pdf" });

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Kirim dokumen" }),
      ).toBeEnabled(),
    );
    expect(screen.getByText("Semua berkas siap dikirim.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Kirim dokumen" }));

    await waitFor(() =>
      expect(
        screen.getByText(
          "Dokumen berhasil dikirim. Admin akan meninjau pengajuan.",
        ),
      ).toBeInTheDocument(),
    );
  });

  it("menandai berkas gagal unggah dan tetap menahan kirim", async () => {
    const user = userEvent.setup();

    uploadFileMock.mockRejectedValue(new Error("UPLOAD_FAILED"));

    renderForm();

    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    await user.upload(input, pdfFile());

    await waitFor(() =>
      expect(
        screen.getByText("Berkas gagal diunggah. Coba lagi."),
      ).toBeInTheDocument(),
    );
    expect(
      screen.getByRole("button", { name: "Kirim dokumen" }),
    ).toBeDisabled();
    expect(
      screen.getByText("Perbaiki berkas yang gagal sebelum mengirim."),
    ).toBeInTheDocument();
  });

  it("memetakan detail 422 ke berkas yang bermasalah", async () => {
    const user = userEvent.setup();

    uploadFileMock.mockResolvedValue({
      objectKey: "legal-documents/org/sk.pdf",
    });
    server.use(
      http.post(`${API}/organizer/verification`, () =>
        HttpResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "Permintaan tidak valid.",
              details: [
                {
                  field: "documents.0.mimeType",
                  code: "FILE_TYPE_NOT_ALLOWED",
                  message: "Tipe berkas tidak diizinkan",
                },
              ],
              requestId: "mock-request",
            },
          },
          { status: 422 },
        ),
      ),
    );

    renderForm();

    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    await user.upload(input, pdfFile());

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Kirim dokumen" }),
      ).toBeEnabled(),
    );

    await user.click(screen.getByRole("button", { name: "Kirim dokumen" }));

    await waitFor(() =>
      expect(
        screen.getByText("Tipe berkas tidak diizinkan"),
      ).toBeInTheDocument(),
    );
    expect(screen.getByText("Pengajuan gagal dikirim")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim dokumen" }),
    ).toBeDisabled();
  });
});
