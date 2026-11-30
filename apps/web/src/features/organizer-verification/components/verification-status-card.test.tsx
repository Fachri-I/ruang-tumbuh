// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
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
  ORGANIZER_VERIFICATION,
  verificationSubmissionFixture,
  type OrganizerVerificationFixture,
} from "@/mocks/fixtures";
import { resetMockVerification } from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { VerificationStatusCard } from "./verification-status-card";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

function renderCard(
  overrides: Partial<OrganizerVerificationFixture> = {},
  email: string | null = "bem.fst@uin-walisongo.ac.id",
) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  const verification = { ...ORGANIZER_VERIFICATION, ...overrides };

  return render(
    <VerificationStatusCard verification={verification} email={email} />,
    { wrapper: Wrapper },
  );
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  server.resetHandlers();
  resetMockVerification();
});

afterAll(() => {
  server.close();
});

describe("VerificationStatusCard", () => {
  it("menahan unggahan saat email belum terverifikasi", () => {
    renderCard({
      emailVerified: false,
      canSubmit: false,
      verificationState: "NOT_SUBMITTED",
    });

    expect(
      screen.getByRole("heading", { name: "Verifikasi email" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Verifikasi email Anda dulu"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Pilih berkas/ }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan form unggah saat belum mengunggah dokumen", () => {
    renderCard({
      verificationState: "NOT_SUBMITTED",
      canSubmit: true,
      current: null,
    });

    expect(
      screen.getByRole("heading", { name: "Unggah berkas legalitas organisasi" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tarik & lepas berkas di sini atau klik untuk unggah" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim dokumen" }),
    ).toBeDisabled();
  });

  it("menampilkan daftar berkas saat pengajuan menunggu tinjauan", () => {
    renderCard({
      verificationState: "PENDING",
      canSubmit: false,
      current: verificationSubmissionFixture(),
    });

    expect(
      screen.getByRole("heading", { name: "Dokumen sedang ditinjau" }),
    ).toBeInTheDocument();
    expect(screen.getByText("sk-kepengurusan.pdf")).toBeInTheDocument();
    expect(screen.getByText("Terkirim")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Tarik & lepas/ }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan catatan admin dan form unggah ulang saat perlu dokumen", () => {
    renderCard({
      verificationState: "NEED_MORE_DOCS",
      canSubmit: true,
      current: verificationSubmissionFixture({
        status: "NEED_MORE_DOCS",
        notes: "Mohon unggah surat rekomendasi terbaru.",
        reviewedAt: "2026-10-28T04:00:00.000Z",
      }),
    });

    expect(
      screen.getByRole("heading", {
        name: "Admin meminta dokumen tambahan",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Mohon unggah surat rekomendasi terbaru."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kirim ulang dokumen" }),
    ).toBeDisabled();
  });

  it("menahan pengajuan bila status belum memungkinkan kirim", () => {
    renderCard({
      verificationState: "NEED_MORE_DOCS",
      canSubmit: false,
      current: verificationSubmissionFixture({ status: "NEED_MORE_DOCS" }),
    });

    expect(
      screen.getByText("Pengajuan belum dapat dikirim"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Tarik & lepas/ }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan alasan penolakan tanpa form", () => {
    renderCard({
      verificationState: "REJECTED",
      canSubmit: false,
      current: verificationSubmissionFixture({
        status: "REJECTED",
        notes: "Dokumen legalitas tidak sesuai.",
        reviewedAt: "2026-10-28T04:00:00.000Z",
      }),
    });

    expect(
      screen.getByRole("heading", { name: "Pengajuan ditolak" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Dokumen legalitas tidak sesuai."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Tarik & lepas/ }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan tautan Buat acara saat organisasi terverifikasi", () => {
    renderCard({
      verificationState: "APPROVED",
      canSubmit: false,
      current: verificationSubmissionFixture({
        status: "APPROVED",
        reviewedAt: "2026-10-28T04:00:00.000Z",
      }),
    });

    expect(
      screen.getByRole("heading", { name: "Organisasi Anda terverifikasi" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Buat acara/ })).toHaveAttribute(
      "href",
      "/organizer/events/new",
    );
  });
});
