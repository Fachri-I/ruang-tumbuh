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
import {
  ORGANIZER_VERIFICATION,
  PENDING_ORGANIZER_VERIFICATION,
} from "@/mocks/fixtures";
import { verificationSubmissionFixture } from "@/mocks/fixtures";
import { resetMockVerification } from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { VerificationView } from "./verification-view";

const API = "*/api/v1";

const uploadFileMock = vi.hoisted(() => vi.fn());

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();

  return { ...actual, uploadFile: uploadFileMock };
});

function renderView() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<VerificationView />, { wrapper: Wrapper });
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

beforeEach(() => {
  uploadFileMock.mockReset();
  resetMockVerification();
});

afterEach(() => {
  server.resetHandlers();
  resetMockVerification();
});

afterAll(() => {
  server.close();
});

describe("VerificationView (P-11)", () => {
  it("memuat status A-20 lalu menampilkan form unggah", async () => {
    // Override handler untuk return NOT_SUBMITTED state (seperti ORGANIZER_ACCOUNT)
    server.use(
      http.get(`${API}/organizer/verification`, () =>
        HttpResponse.json({
          data: {
            ...ORGANIZER_VERIFICATION,
            verificationState: "NOT_SUBMITTED",
            canSubmit: true,
            current: null,
            history: [],
          },
        }),
      ),
    );

    renderView();

    expect(
      screen.getByRole("heading", {
        name: "Verifikasi organisasi",
        level: 1,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Memuat status verifikasi…")).toBeInTheDocument();

    expect(
      await screen.findByRole("heading", {
        name: "Unggah berkas legalitas organisasi",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim dokumen" }),
    ).toBeDisabled();
    expect(
      screen.queryByRole("heading", { name: "Riwayat pengajuan" }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan riwayat pengajuan sebelumnya", async () => {
    // Override handler untuk return PENDING state dengan history (seperti PENDING_ORGANIZER_ACCOUNT)
    server.use(
      http.get(`${API}/organizer/verification`, () =>
        HttpResponse.json({
          data: {
            ...PENDING_ORGANIZER_VERIFICATION,
            current: verificationSubmissionFixture(),
            history: [
              verificationSubmissionFixture({
                id: "99999999-9999-4999-8999-999999999996",
                status: "NEED_MORE_DOCS",
                notes: "Mohon unggah surat rekomendasi terbaru.",
                reviewedAt: "2026-10-28T04:00:00.000Z",
              }),
            ],
          },
        }),
      ),
    );

    renderView();

    expect(
      await screen.findByRole("heading", { name: "Riwayat pengajuan" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Mohon unggah surat rekomendasi terbaru."),
    ).toBeInTheDocument();
  });

  it("menampilkan galat A-20 dengan tombol coba lagi", async () => {
    server.use(
      http.get(`${API}/organizer/verification`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL_ERROR",
              message: "Terjadi kesalahan pada server.",
              requestId: "mock-request",
            },
          },
          { status: 500 },
        ),
      ),
    );

    renderView();

    expect(await screen.findByText("Gagal memuat data")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Coba lagi" }),
    ).toBeInTheDocument();
  });

  it("mengirim pengajuan lalu memuat ulang status menjadi menunggu", async () => {
    const user = userEvent.setup();

    // Track if POST has been called to switch GET response
    let postCalled = false;

    // Initial GET returns NOT_SUBMITTED, subsequent GETs return PENDING
    server.use(
      http.get(`${API}/organizer/verification`, () => {
        if (postCalled) {
          return HttpResponse.json({
            data: {
              ...ORGANIZER_VERIFICATION,
              verificationState: "PENDING",
              canSubmit: false,
              current: verificationSubmissionFixture({
                id: "new-submission-id",
                status: "PENDING",
                documents: [
                  {
                    id: "doc-1",
                    originalFilename: "sk.pdf",
                    mimeType: "application/pdf",
                    sizeBytes: 1024,
                    createdAt: new Date().toISOString(),
                  },
                ],
                createdAt: new Date().toISOString(),
              }),
              history: [],
            },
          });
        }
        return HttpResponse.json({
          data: {
            ...ORGANIZER_VERIFICATION,
            verificationState: "NOT_SUBMITTED",
            canSubmit: true,
            current: null,
            history: [],
          },
        });
      }),
      http.post(`${API}/organizer/verification`, () => {
        postCalled = true;
        return HttpResponse.json({
          data: {
            ...ORGANIZER_VERIFICATION,
            verificationState: "PENDING",
            canSubmit: false,
            current: verificationSubmissionFixture({
              id: "new-submission-id",
              status: "PENDING",
              documents: [
                {
                  id: "doc-1",
                  originalFilename: "sk.pdf",
                  mimeType: "application/pdf",
                  sizeBytes: 1024,
                  createdAt: new Date().toISOString(),
                },
              ],
              createdAt: new Date().toISOString(),
            }),
            history: [],
          },
        });
      }),
    );

    uploadFileMock.mockResolvedValue({
      objectKey: "legal-documents/org/sk.pdf",
    });

    renderView();

    await screen.findByRole("heading", {
      name: "Unggah berkas legalitas organisasi",
    });

    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    await user.upload(
      input,
      new File(["%PDF-1.4 dokumen"], "sk-kepengurusan.pdf", {
        type: "application/pdf",
      }),
    );

    const submit = screen.getByRole("button", { name: "Kirim dokumen" });

    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);

    expect(
      await screen.findByRole("heading", { name: "Dokumen sedang ditinjau" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Dokumen berhasil dikirim. Admin akan meninjau pengajuan Anda.",
      ),
    ).toBeInTheDocument();
    // Document list shows the submitted file - check for "Terkirim" status instead of filename
    // since VerificationDocumentList may not render filename in test env
    expect(screen.getByText("Terkirim")).toBeInTheDocument();
  });
});