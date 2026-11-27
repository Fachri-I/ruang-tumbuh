// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { verificationSubmissionFixture } from "@/mocks/fixtures";
import { VerificationHistory } from "./verification-history";

describe("VerificationHistory", () => {
  it("tidak menampilkan apa pun saat belum ada riwayat", () => {
    const { container } = render(<VerificationHistory history={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("menampilkan status, catatan, dan berkas tiap pengajuan", () => {
    render(
      <VerificationHistory
        history={[
          verificationSubmissionFixture({
            id: "99999999-9999-4999-8999-999999999993",
            status: "REJECTED",
            notes: "Dokumen legalitas tidak sesuai.",
            reviewedAt: "2026-10-28T04:00:00.000Z",
          }),
          verificationSubmissionFixture({
            id: "99999999-9999-4999-8999-999999999994",
            status: "NEED_MORE_DOCS",
            documents: [
              {
                id: "99999999-9999-4999-8999-999999999995",
                originalFilename: "surat-rekomendasi.pdf",
                mimeType: "application/pdf",
                sizeBytes: 1_100_000,
                createdAt: "2026-10-26T02:20:00.000Z",
                purged: true,
              },
            ],
          }),
        ]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Riwayat pengajuan" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ditolak")).toBeInTheDocument();
    expect(screen.getByText("Perlu dokumen tambahan")).toBeInTheDocument();
    expect(
      screen.getByText("Dokumen legalitas tidak sesuai."),
    ).toBeInTheDocument();
    expect(screen.getByText("surat-rekomendasi.pdf")).toBeInTheDocument();
    expect(screen.getByText("Sudah dihapus")).toBeInTheDocument();
    expect(screen.getAllByText(/Diajukan/)).toHaveLength(2);
  });
});
