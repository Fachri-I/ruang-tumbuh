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
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  MOCK_ADMIN_PURGED_DOCUMENT_ID,
  MOCK_ADMIN_VERIFICATION_ID,
} from "@/mocks/fixtures";
import { server } from "@/mocks/server";
import type { VerificationDocument } from "@/lib/types/contracts";
import { AdminVerificationDocumentList } from "./admin-verification-document-list";

const API = "*/api/v1";
const DOC_A = "99999999-9999-4999-8999-999999999911";
const DOC_B = "99999999-9999-4999-8999-999999999912";

const DOCUMENTS: VerificationDocument[] = [
  {
    id: DOC_A,
    originalFilename: "SK Organisasi Mahasiswa.pdf",
    mimeType: "application/pdf",
    sizeBytes: 2516582,
    createdAt: "2026-12-11T02:15:00.000Z",
  },
  {
    id: DOC_B,
    originalFilename: "Surat Pengantar Pembina.pdf",
    mimeType: "application/pdf",
    sizeBytes: 1153433,
    createdAt: "2026-12-11T02:15:00.000Z",
  },
];

function renderList(props: {
  documents?: VerificationDocument[];
  validIds?: ReadonlySet<string>;
  onToggleValid?: (id: string) => void;
  onDocumentUnavailable?: (id: string) => void;
  readOnly?: boolean;
}) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  return render(
    <AdminVerificationDocumentList
      verificationId={MOCK_ADMIN_VERIFICATION_ID}
      documents={props.documents ?? DOCUMENTS}
      validIds={props.validIds ?? new Set()}
      onToggleValid={props.onToggleValid ?? vi.fn()}
      onDocumentUnavailable={props.onDocumentUnavailable ?? vi.fn()}
      readOnly={props.readOnly}
    />,
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("AdminVerificationDocumentList (P-16)", () => {
  it("menampilkan berkas dan menandai valid", async () => {
    const user = userEvent.setup();
    const onToggleValid = vi.fn();

    renderList({ onToggleValid });

    expect(screen.getByText("SK Organisasi Mahasiswa.pdf")).toBeInTheDocument();
    expect(screen.getByText("Surat Pengantar Pembina.pdf")).toBeInTheDocument();
    expect(screen.getAllByText("2,4 MB").length).toBe(1);

    await user.click(
      screen.getByRole("button", {
        name: "Tandai valid SK Organisasi Mahasiswa.pdf",
      }),
    );

    expect(onToggleValid).toHaveBeenCalledWith(DOC_A);
  });

  it("menandai tombol sebagai pressed bila berkas sudah valid", () => {
    renderList({ validIds: new Set([DOC_A]) });

    expect(
      screen.getByRole("button", {
        name: "Tandai valid SK Organisasi Mahasiswa.pdf",
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Tervalidasi")).toBeInTheDocument();
  });

  it("membuka tautan pratinjau sementara", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockReturnValue(null);

    renderList({});
    await user.click(
      screen.getByRole("button", {
        name: "Pratinjau SK Organisasi Mahasiswa.pdf",
      }),
    );

    expect(
      await screen.findByRole("link", { name: /Buka berkas/ }),
    ).toHaveAttribute(
      "href",
      `https://storage.example/legal-documents/${MOCK_ADMIN_VERIFICATION_ID}/${DOC_A}?X-Amz-Signature=mock&X-Amz-Expires=120`,
    );
    expect(open).toHaveBeenCalledWith(
      expect.stringContaining("storage.example"),
      "_blank",
      "noopener,noreferrer",
    );

    open.mockRestore();
  });

  it("menonaktifkan berkas yang sudah dihapus sesuai retensi", () => {
    renderList({
      documents: [
        {
          id: MOCK_ADMIN_PURGED_DOCUMENT_ID,
          originalFilename: "Surat Mandat.pdf",
          mimeType: "application/pdf",
          sizeBytes: 640000,
          createdAt: "2026-12-11T02:15:00.000Z",
          purged: true,
        },
      ],
    });

    expect(screen.getByText("Berkas dihapus")).toBeInTheDocument();
    expect(
      screen.getByText("Berkas dihapus sesuai kebijakan retensi."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Pratinjau Surat Mandat.pdf" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Tandai valid Surat Mandat.pdf" }),
    ).toBeDisabled();
  });

  it("menangani 404 saat berkas dihapus setelah halaman dimuat", async () => {
    const user = userEvent.setup();
    const onDocumentUnavailable = vi.fn();

    server.use(
      http.post(
        `${API}/admin/verifications/:verificationId/documents/:documentId/preview-url`,
        () =>
          HttpResponse.json(
            {
              error: {
                code: "NOT_FOUND",
                message: "Berkas tidak ditemukan.",
                requestId: "req-404",
              },
            },
            { status: 404 },
          ),
      ),
    );

    renderList({ onDocumentUnavailable });

    await user.click(
      screen.getByRole("button", {
        name: "Pratinjau SK Organisasi Mahasiswa.pdf",
      }),
    );

    expect(
      await screen.findByText(
        "Berkas dihapus sesuai kebijakan retensi. Minta penyelenggara mengunggah ulang dokumen.",
      ),
    ).toBeInTheDocument();
    expect(onDocumentUnavailable).toHaveBeenCalledWith(DOC_A);
    await waitFor(() =>
      expect(
        screen.getByRole("button", {
          name: "Pratinjau SK Organisasi Mahasiswa.pdf",
        }),
      ).toBeDisabled(),
    );
  });

  it("menampilkan galat pratinjau selain 404", async () => {
    const user = userEvent.setup();
    const onDocumentUnavailable = vi.fn();

    server.use(
      http.post(
        `${API}/admin/verifications/:verificationId/documents/:documentId/preview-url`,
        () =>
          HttpResponse.json(
            {
              error: {
                code: "INTERNAL_ERROR",
                message: "Gagal membuat tautan pratinjau.",
                requestId: "req-500",
              },
            },
            { status: 500 },
          ),
      ),
    );

    renderList({ onDocumentUnavailable });

    await user.click(
      screen.getByRole("button", {
        name: "Pratinjau SK Organisasi Mahasiswa.pdf",
      }),
    );

    expect(
      await screen.findByText("Gagal membuat tautan pratinjau."),
    ).toBeInTheDocument();
    expect(onDocumentUnavailable).not.toHaveBeenCalled();
  });

  it("menonaktifkan tandai valid pada pengajuan yang sudah diputuskan", () => {
    renderList({ readOnly: true });

    expect(
      screen.getByRole("button", {
        name: "Tandai valid SK Organisasi Mahasiswa.pdf",
      }),
    ).toBeDisabled();
  });

  it("menampilkan keterangan saat belum ada berkas", () => {
    renderList({ documents: [] });

    expect(screen.getByText("Belum ada berkas terlampir.")).toBeInTheDocument();
  });
});
