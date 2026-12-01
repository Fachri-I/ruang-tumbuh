// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuthSplitLayout } from "./auth-split-layout";

describe("AuthSplitLayout", () => {
  it("merender panel merek dan formulir", () => {
    render(
      <AuthSplitLayout>
        <p>Formulir</p>
      </AuthSplitLayout>,
    );

    expect(
      screen.getByRole("heading", {
        name: "Tumbuh bersama kegiatan kampus",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Formulir").length).toBeGreaterThan(0);
    expect(screen.queryByText("Host admin")).not.toBeInTheDocument();
  });

  it("menampilkan penanda host admin pada varian admin", () => {
    render(
      <AuthSplitLayout variant="admin">
        <p>Formulir</p>
      </AuthSplitLayout>,
    );

    expect(screen.getByText("Host admin")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Kelola verifikasi penyelenggara",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Portal Akses Super Admin")).toBeInTheDocument();
  });
});
