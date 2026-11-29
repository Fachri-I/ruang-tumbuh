// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STUDENT_ACCOUNT } from "@/mocks/fixtures";
import { qk } from "@/lib/api/query-keys";
import { PublicHeader } from "./public-header";

const nav = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  usePathname: () => "/",
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderHeader() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  render(<PublicHeader />, { wrapper: Wrapper });

  return client;
}

describe("PublicHeader", () => {
  beforeEach(() => {
    nav.push.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("menampilkan Masuk dan Daftar untuk tamu", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(401, {
          error: {
            code: "UNAUTHENTICATED",
            message: "Sesi tidak ditemukan.",
            requestId: "req-1",
          },
        }),
      ),
    );

    renderHeader();

    const loginLinks = await screen.findAllByRole("link", { name: "Masuk" });
    const signupLinks = screen.getAllByRole("link", { name: "Daftar" });

    expect(loginLinks[0]).toHaveAttribute("href", "/login");
    expect(signupLinks[0]).toHaveAttribute("href", "/signup");
    expect(
      screen.queryByRole("button", { name: /Menu akun/ }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan tautan utama dan menu avatar saat login", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(200, { data: STUDENT_ACCOUNT })),
    );

    const user = userEvent.setup();

    renderHeader();

    expect(
      await screen.findByRole("button", {
        name: `Menu akun ${STUDENT_ACCOUNT.displayName}`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Pendaftaran Saya" })[0],
    ).toHaveAttribute("href", STUDENT_ACCOUNT.homePath);

    await user.click(
      screen.getByRole("button", {
        name: `Menu akun ${STUDENT_ACCOUNT.displayName}`,
      }),
    );

    expect(screen.getByRole("button", { name: "Keluar" })).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Pendaftaran Saya" }),
    ).toHaveLength(2);
  });

  it("Keluar memanggil A-06, membuang cache, lalu kembali ke katalog", async () => {
    let meCalls = 0;
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, _init?: RequestInit) => {
        const url = String(input);

        if (url.endsWith("/auth/logout")) {
          return new Response(null, { status: 204 });
        }

        meCalls += 1;

        if (meCalls > 1) {
          return jsonResponse(401, {
            error: {
              code: "UNAUTHENTICATED",
              message: "Sesi tidak ditemukan.",
              requestId: "req-2",
            },
          });
        }

        return jsonResponse(200, { data: STUDENT_ACCOUNT });
      },
    );

    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    const client = renderHeader();

    await user.click(
      await screen.findByRole("button", {
        name: `Menu akun ${STUDENT_ACCOUNT.displayName}`,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Keluar" }));

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/"));

    const logoutCall = fetchMock.mock.calls.find(([input]) =>
      String(input).endsWith("/auth/logout"),
    );

    expect(logoutCall?.[1]).toMatchObject({ method: "POST" });
    await waitFor(() => expect(client.getQueryData(qk.session())).toBeNull());
    expect(
      (await screen.findAllByRole("link", { name: "Masuk" })).length,
    ).toBeGreaterThan(0);
  });

  it("menu tamu di mobile dapat dibuka dan ditutup dengan Escape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(401, {
          error: {
            code: "UNAUTHENTICATED",
            message: "Sesi tidak ditemukan.",
            requestId: "req-1",
          },
        }),
      ),
    );

    const user = userEvent.setup();

    renderHeader();

    const trigger = await screen.findByRole("button", { name: "Buka menu" });

    await user.click(trigger);

    expect(screen.getByRole("button", { name: "Tutup menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(document.getElementById("public-guest-menu")).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(screen.getByRole("button", { name: "Buka menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(
      document.getElementById("public-guest-menu"),
    ).not.toBeInTheDocument();
  });
});
