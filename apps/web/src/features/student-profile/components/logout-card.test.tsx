// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
import { server } from "@/mocks/server";
import { LogoutCard } from "./logout-card";

const nav = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  usePathname: () => "/",
}));

function renderCard() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<LogoutCard />, { wrapper: Wrapper });
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  server.resetHandlers();
  nav.push.mockClear();
});

afterAll(() => {
  server.close();
});

describe("LogoutCard (P-10)", () => {
  it("meminta konfirmasi lalu keluar ke katalog", async () => {
    const user = userEvent.setup();
    renderCard();

    await user.click(screen.getByRole("button", { name: "Keluar" }));

    const dialog = await screen.findByRole("dialog");

    expect(within(dialog).getByText("Keluar dari akun?")).toBeInTheDocument();
    expect(nav.push).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Keluar" }));

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/"));
  });
});
