// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
import { qk } from "@/lib/api/query-keys";
import {
  ADMIN_ACCOUNT,
  MOCK_PASSWORD,
  RATE_LIMITED_EMAIL,
} from "@/mocks/fixtures";
import { server } from "@/mocks/server";
import { AdminLoginForm } from "./admin-login-form";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/",
}));

function renderForm() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  const view = render(<AdminLoginForm />, { wrapper: Wrapper });

  return { client, ...view };
}

async function submit(
  user: ReturnType<typeof userEvent.setup>,
  email: string,
  password = MOCK_PASSWORD,
) {
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Kata sandi"), password);
  await user.click(screen.getByRole("button", { name: "Masuk" }));
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => replace.mockClear());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("AdminLoginForm (P-18)", () => {
  it("hanya memuat email, kata sandi, dan tombol masuk", () => {
    renderForm();

    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Kata sandi")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Masuk" })).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByText(/Lupa kata sandi/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Daftar/)).not.toBeInTheDocument();
  });

  it("menampilkan pesan generik saat kredensial salah", async () => {
    const user = userEvent.setup();
    renderForm();

    await submit(user, ADMIN_ACCOUNT.email, "Salah#2026");

    expect(
      await screen.findByText("Email atau kata sandi salah"),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("memakai menit dari Retry-After A-35 saat percobaan dibatasi", async () => {
    const user = userEvent.setup();
    renderForm();

    await submit(user, RATE_LIMITED_EMAIL);

    expect(
      await screen.findByText(
        "Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.",
      ),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("mengarahkan admin ke P-17 dan mengisi cache sesi admin", async () => {
    const user = userEvent.setup();
    const { client } = renderForm();

    await submit(user, ADMIN_ACCOUNT.email);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(client.getQueryData(qk.adminSession())).toEqual(ADMIN_ACCOUNT);
  });

  it("menampilkan galat validasi sebelum menghubungi API", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText("Email"), "bukan-email");
    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(
      await screen.findByText("Format email tidak valid"),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
