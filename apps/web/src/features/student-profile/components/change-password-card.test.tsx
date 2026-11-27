// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { MOCK_PASSWORD } from "@/mocks/fixtures";
import { server } from "@/mocks/server";
import { ChangePasswordCard } from "./change-password-card";

function renderCard() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<ChangePasswordCard />, { wrapper: Wrapper });
}

async function fill(
  user: ReturnType<typeof userEvent.setup>,
  values: { current: string; next: string; confirm: string },
) {
  await user.type(screen.getByLabelText("Kata sandi lama"), values.current);
  await user.type(screen.getByLabelText("Kata sandi baru"), values.next);
  await user.type(
    screen.getByLabelText("Konfirmasi kata sandi"),
    values.confirm,
  );
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe("ChangePasswordCard (P-10)", () => {
  it("menampilkan CURRENT_PASSWORD_INCORRECT pada field kata sandi lama", async () => {
    const user = userEvent.setup();
    renderCard();

    await fill(user, {
      current: "Salah#2026",
      next: "Baru#2026",
      confirm: "Baru#2026",
    });
    await user.click(screen.getByRole("button", { name: "Simpan kata sandi" }));

    expect(
      await screen.findByText("Kata sandi lama salah"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Kata sandi lama")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("menampilkan pesan sukses dan mengosongkan form", async () => {
    const user = userEvent.setup();
    renderCard();

    await fill(user, {
      current: MOCK_PASSWORD,
      next: "Baru#2026",
      confirm: "Baru#2026",
    });
    await user.click(screen.getByRole("button", { name: "Simpan kata sandi" }));

    expect(
      await screen.findByText(
        "Kata sandi berhasil diubah. Sesi lain telah diakhiri.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Kata sandi lama")).toHaveValue("");
    expect(screen.getByLabelText("Kata sandi baru")).toHaveValue("");
  });

  it("menolak konfirmasi yang tidak cocok tanpa mengirim permintaan", async () => {
    const user = userEvent.setup();
    renderCard();

    await fill(user, {
      current: MOCK_PASSWORD,
      next: "Baru#2026",
      confirm: "Beda#2026",
    });
    await user.click(screen.getByRole("button", { name: "Simpan kata sandi" }));

    expect(
      await screen.findByText("Konfirmasi kata sandi tidak cocok"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        "Kata sandi berhasil diubah. Sesi lain telah diakhiri.",
      ),
    ).not.toBeInTheDocument();
  });
});
