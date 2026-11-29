// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { STUDENT_PROFILE } from "@/mocks/fixtures";
import { resetMockStudentProfile } from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { ProfileForm } from "./profile-form";

function renderForm() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<ProfileForm profile={{ ...STUDENT_PROFILE }} />, {
    wrapper: Wrapper,
  });
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  server.resetHandlers();
  resetMockStudentProfile();
});

afterAll(() => {
  server.close();
});

describe("ProfileForm (P-10)", () => {
  it("menyimpan nama dan NIM lewat A-14", async () => {
    const user = userEvent.setup();
    renderForm();

    const name = screen.getByLabelText("Nama Lengkap");
    const nim = screen.getByLabelText("NIM (opsional)");

    await user.clear(name);
    await user.type(name, "Nabila Rahma Putri");
    await user.clear(nim);
    await user.type(nim, "2206099999");
    await user.click(screen.getByRole("button", { name: "Simpan" }));

    expect(await screen.findByText("Data diri tersimpan.")).toBeInTheDocument();
    expect(name).toHaveValue("Nabila Rahma Putri");
    expect(nim).toHaveValue("2206099999");
  });

  it("menolak nama kosong tanpa mengirim permintaan", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.clear(screen.getByLabelText("Nama Lengkap"));
    await user.click(screen.getByRole("button", { name: "Simpan" }));

    expect(
      await screen.findByText("Nama tidak boleh kosong"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Data diri tersimpan.")).not.toBeInTheDocument();
  });

  it("mengosongkan NIM menjadi null", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.clear(screen.getByLabelText("NIM (opsional)"));
    await user.click(screen.getByRole("button", { name: "Simpan" }));

    expect(await screen.findByText("Data diri tersimpan.")).toBeInTheDocument();
    expect(screen.getByLabelText("NIM (opsional)")).toHaveValue("");
  });
});
