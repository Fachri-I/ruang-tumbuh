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
import { server } from "@/mocks/server";
import { AdminShell } from "./admin-shell";

const { push, pathname } = vi.hoisted(() => ({
  push: vi.fn(),
  pathname: { current: "/" },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
  useRouter: () => ({ push }),
}));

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

function renderWithClient(node: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  return render(node, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => {
  push.mockClear();
  pathname.current = "/";
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("AdminShell", () => {
  it("menampilkan penanda host admin, navigasi, dan nama admin", () => {
    renderWithClient(
      <AdminShell displayName="Super Admin">
        <main id="main">Konten</main>
      </AdminShell>,
    );

    expect(screen.getByText("Host admin")).toBeInTheDocument();
    expect(screen.getByText("Super Admin")).toBeInTheDocument();
    expect(screen.getByText("Konten")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Lewati ke konten" }),
    ).toHaveAttribute("href", "#main");
    expect(
      screen.getAllByRole("link", { name: "Analitik" }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole("button", { name: "Keluar" }).length,
    ).toBeGreaterThanOrEqual(2);
  });

  it("keluar lewat A-36 lalu kembali ke halaman masuk", async () => {
    const user = userEvent.setup();

    renderWithClient(
      <AdminShell displayName="Super Admin">
        <main id="main">Konten</main>
      </AdminShell>,
    );

    await user.click(screen.getAllByRole("button", { name: "Keluar" })[0]!);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
  });
});
