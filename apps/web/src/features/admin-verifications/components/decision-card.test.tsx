// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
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
} from "vitest";
import {
  MOCK_ADMIN_VERIFICATION_ID,
  resetMockAdminVerifications,
} from "@/mocks/fixtures";
import { server } from "@/mocks/server";
import type { AdminVerificationDetail } from "@/lib/types/contracts";
import { DecisionCard } from "./decision-card";

const API = "*/api/v1";

function detail(
  overrides: Partial<AdminVerificationDetail> = {},
): AdminVerificationDetail {
  return {
    id: MOCK_ADMIN_VERIFICATION_ID,
    status: "PENDING",
    notes: null,
    createdAt: "2026-12-11T02:20:00.000Z",
    reviewedAt: null,
    documents: [
      {
        id: "99999999-9999-4999-8999-999999999911",
        originalFilename: "SK Organisasi Mahasiswa.pdf",
        mimeType: "application/pdf",
        sizeBytes: 2516582,
        createdAt: "2026-12-11T02:15:00.000Z",
      },
    ],
    reviewedBy: null,
    organization: {
      id: "99999999-9999-4999-8999-999999999901",
      name: "HIMA Informatika",
      email: "himatif@univ.ac.id",
      emailDomain: "univ.ac.id",
      domainAutoValidated: true,
      createdAt: "2026-12-01T02:00:00.000Z",
      emailVerifiedAt: "2026-12-01T02:10:00.000Z",
    },
    history: [],
    ...overrides,
  };
}

function renderCard(props: {
  detail?: AdminVerificationDetail;
  allDocumentsValid?: boolean;
}) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  return render(
    <DecisionCard
      detail={props.detail ?? detail()}
      allDocumentsValid={props.allDocumentsValid ?? false}
    />,
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => resetMockAdminVerifications());
afterEach(() => {
  resetMockAdminVerifications();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("DecisionCard (P-16)", () => {
  it("menonaktifkan Setujui sampai semua berkas valid", () => {
    renderCard({ allDocumentsValid: false });

    expect(screen.getByRole("button", { name: "Setujui" })).toBeDisabled();
    expect(
      screen.getByText("Tandai semua berkas valid untuk mengaktifkan Setujui."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Minta dokumen tambahan" }),
    ).toBeEnabled();
    expect(screen.getByRole("button", { name: "Tolak" })).toBeEnabled();
  });

  it("mewajibkan catatan untuk menolak sebelum dialog dibuka", async () => {
    const user = userEvent.setup();
    renderCard({ allDocumentsValid: false });

    await user.click(screen.getByRole("button", { name: "Tolak" }));

    const alert = await screen.findByRole("alert");

    expect(
      within(alert).getByText(
        "Catatan wajib diisi untuk meminta dokumen tambahan atau menolak.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Tolak pengajuan?" }),
    ).not.toBeInTheDocument();
  });

  it("menyetujui setelah konfirmasi dan menampilkan hasilnya", async () => {
    const user = userEvent.setup();
    renderCard({ allDocumentsValid: true });

    await user.click(screen.getByRole("button", { name: "Setujui" }));

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Setujui pengajuan?" }),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Setujui" }));

    expect(
      await screen.findByText(
        "Pengajuan disetujui. Email penerimaan masuk antrean.",
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("mengirim catatan saat menolak pengajuan", async () => {
    const user = userEvent.setup();
    renderCard({ allDocumentsValid: false });

    await user.type(
      screen.getByLabelText("Catatan"),
      "Dokumen legalitas tidak sesuai.",
    );
    await user.click(screen.getByRole("button", { name: "Tolak" }));

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Tolak pengajuan?" }),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Tolak" }));

    expect(
      await screen.findByText(
        "Pengajuan ditolak. Email penolakan beserta catatan masuk antrean.",
      ),
    ).toBeInTheDocument();
  });

  it("menampilkan pesan diproses admin lain saat 409", async () => {
    const user = userEvent.setup();

    server.use(
      http.post(`${API}/admin/verifications/:verificationId/decision`, () =>
        HttpResponse.json(
          {
            error: {
              code: "VERIFICATION_ALREADY_DECIDED",
              message: "Pengajuan ini sudah diputuskan.",
              requestId: "req-409",
            },
          },
          { status: 409 },
        ),
      ),
    );

    renderCard({ allDocumentsValid: true });

    await user.click(screen.getByRole("button", { name: "Setujui" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Setujui" }));

    expect(
      await screen.findByText(
        "Pengajuan ini sudah diproses admin lain. Data terbaru sedang dimuat.",
      ),
    ).toBeInTheDocument();
  });

  it("menampilkan detail galat 422 dari API", async () => {
    const user = userEvent.setup();

    server.use(
      http.post(`${API}/admin/verifications/:verificationId/decision`, () =>
        HttpResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "Permintaan tidak valid.",
              details: [
                {
                  field: "notes",
                  code: "too_big",
                  message: "Catatan maksimal 2.000 karakter",
                },
              ],
              requestId: "req-422",
            },
          },
          { status: 422 },
        ),
      ),
    );

    renderCard({ allDocumentsValid: true });

    await user.click(screen.getByRole("button", { name: "Setujui" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Setujui" }));

    expect(
      await screen.findByText("Catatan maksimal 2.000 karakter"),
    ).toBeInTheDocument();
  });

  it("menampilkan state sudah diputuskan tanpa aksi", () => {
    renderCard({
      detail: detail({
        status: "APPROVED",
        notes: "Dokumen lengkap.",
        reviewedAt: "2026-12-14T02:00:00.000Z",
        reviewedBy: { id: "admin", fullName: "Super Admin" },
      }),
      allDocumentsValid: false,
    });

    expect(screen.getByText("Terverifikasi")).toBeInTheDocument();
    expect(screen.getByText("Dokumen lengkap.")).toBeInTheDocument();
    expect(screen.getByText("Super Admin")).toBeInTheDocument();
    expect(
      screen.getByText("Keputusan akhir tidak dapat diubah lewat halaman ini."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Setujui" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Catatan")).not.toBeInTheDocument();
  });

  it("menampilkan catatan kosong pada keputusan tanpa catatan", () => {
    renderCard({
      detail: detail({
        status: "REJECTED",
        notes: null,
        reviewedAt: "2026-12-14T02:00:00.000Z",
        reviewedBy: null,
      }),
      allDocumentsValid: false,
    });

    expect(screen.getByText("Tidak ada catatan.")).toBeInTheDocument();
    expect(screen.getByText("admin")).toBeInTheDocument();
  });
});
