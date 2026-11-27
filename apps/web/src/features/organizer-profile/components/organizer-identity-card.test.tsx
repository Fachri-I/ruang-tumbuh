// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ORGANIZER_PROFILE } from "@/mocks/fixtures";
import { OrganizerIdentityCard } from "./organizer-identity-card";

describe("OrganizerIdentityCard (P-20)", () => {
  it("menampilkan identitas hanya baca, status, dan tanggal", () => {
    render(<OrganizerIdentityCard profile={ORGANIZER_PROFILE} />);

    expect(
      screen.getByRole("heading", { name: "Identitas organisasi" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("HMJ Ekonomi Syariah UIN Walisongo"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("hmj.ekonomi@uin-walisongo.ac.id"),
    ).toBeInTheDocument();
    expect(screen.getByText("Terverifikasi")).toBeInTheDocument();
    expect(screen.getByText(/20 Okt 2026/)).toBeInTheDocument();
    expect(screen.getByText(/22 Okt 2026/)).toBeInTheDocument();
    expect(
      screen.getByText("Perubahan nama atau email lewat admin."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("menjelaskan status belum terverifikasi tanpa tanggal persetujuan", () => {
    render(
      <OrganizerIdentityCard
        profile={{
          ...ORGANIZER_PROFILE,
          verificationState: "NOT_SUBMITTED",
          approvedAt: null,
        }}
      />,
    );

    expect(screen.getByText("Belum mengunggah dokumen")).toBeInTheDocument();
    expect(screen.getByText("Belum diverifikasi")).toBeInTheDocument();
  });
});
