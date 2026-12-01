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
import { Compass } from "lucide-react";
import { server } from "@/mocks/server";
import { AppShell, identityInitials, isNavItemActive } from "./app-shell";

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

describe("identityInitials", () => {
  it("mengambil huruf awal nama depan dan belakang", () => {
    expect(identityInitials("Nabila Rahma")).toBe("NR");
    expect(identityInitials("BEM")).toBe("B");
    expect(identityInitials("   ")).toBe("?");
  });
});

describe("isNavItemActive", () => {
  const item = {
    href: "/organizer/events",
    label: "Acara Saya",
    icon: Compass,
    activePrefixes: ["/organizer/events"],
  };

  it("aktif pada path itu sendiri dan turunannya", () => {
    expect(isNavItemActive("/organizer/events", item)).toBe(true);
    expect(isNavItemActive("/organizer/events/abc", item)).toBe(true);
    expect(isNavItemActive("/organizer", item)).toBe(false);
    expect(isNavItemActive("/organizer/events-lain", item)).toBe(false);
  });
});

describe("AppShell", () => {
  it("menampilkan sidebar, bottom nav, dan identitas mahasiswa", () => {
    pathname.current = "/student/registrations";

    renderWithClient(
      <AppShell
        variant="student"
        identity={{ displayName: "Nabila Rahma", email: "nabila@example.com" }}
      >
        <main id="main">Konten</main>
      </AppShell>,
    );

    // Nama muncul di header (avatar link) dan sidebar; cukup pastikan ada minimal 1
    expect(screen.getAllByText("Nabila Rahma").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("nabila@example.com")).toBeInTheDocument();
    expect(screen.getByText("Konten")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Lewati ke konten" }),
    ).toHaveAttribute("href", "#main");

    const links = screen.getAllByRole("link", { name: "Pendaftaran Saya" });
    expect(links.length).toBeGreaterThanOrEqual(2);
    expect(links[0]).toHaveAttribute("aria-current", "page");
    expect(
      screen.getAllByRole("link", { name: "Katalog" })[0],
    ).not.toHaveAttribute("aria-current");
    expect(
      screen.queryByRole("button", { name: "Keluar" }),
    ).not.toBeInTheDocument();
  });

  it("menandai Katalog aktif pada dashboard mahasiswa (/student)", () => {
    pathname.current = "/student";

    renderWithClient(
      <AppShell variant="student" identity={{ displayName: "Nabila Rahma" }}>
        <p>Konten</p>
      </AppShell>,
    );

    expect(
      screen.getAllByRole("link", { name: "Katalog" })[0],
    ).toHaveAttribute("aria-current", "page");
  });

  it("tidak menandai Katalog aktif pada halaman publik /events", () => {
    pathname.current = "/events/abc";

    renderWithClient(
      <AppShell variant="student" identity={{ displayName: "Nabila Rahma" }}>
        <p>Konten</p>
      </AppShell>,
    );

    expect(
      screen.getAllByRole("link", { name: "Katalog" })[0],
    ).not.toHaveAttribute("aria-current", "page");
  });

  it("menampilkan penanda portal dan menu penyelenggara", () => {
    pathname.current = "/organizer/events/abc/registrations";

    renderWithClient(
      <AppShell
        variant="organizer"
        identity={{ displayName: "HMJ Ekonomi", email: "hmj@univ.ac.id" }}
      >
        <p>Konten</p>
      </AppShell>,
    );

    expect(screen.getByText("Ruang Tumbuh Portal")).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Acara Saya" })[0],
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByText("HMJ Ekonomi").length).toBeGreaterThanOrEqual(1);
  });

  it("menampilkan host admin dan menandai Analitik pada root", () => {
    pathname.current = "/";

    renderWithClient(
      <AppShell variant="admin" identity={{ displayName: "Super Admin" }}>
        <p>Konten</p>
      </AppShell>,
    );

    expect(screen.getByText("Host admin")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Analitik" })[0]).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      screen.getAllByRole("link", { name: "Antrean Verifikasi" })[0],
    ).not.toHaveAttribute("aria-current");
  });

  it("menandai Antrean Verifikasi aktif dan keluar lewat A-36", async () => {
    const user = userEvent.setup();
    pathname.current = "/verifications/abc";

    renderWithClient(
      <AppShell variant="admin" identity={{ displayName: "Super Admin" }}>
        <p>Konten</p>
      </AppShell>,
    );

    expect(
      screen.getAllByRole("link", { name: "Antrean Verifikasi" })[0],
    ).toHaveAttribute("aria-current", "page");

    await user.click(screen.getAllByRole("button", { name: "Keluar" })[0]!);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
  });

  it("menampilkan SproutBackground di dashboard mahasiswa dan penyelenggara", () => {
    pathname.current = "/student/katalog";
    const { unmount } = renderWithClient(
      <AppShell variant="student" identity={{ displayName: "Nabila" }}>
        <p>Konten Mahasiswa</p>
      </AppShell>,
    );

    const bgStudent = screen.getByTestId("sprout-background");
    expect(bgStudent).toBeInTheDocument();
    expect(bgStudent).toHaveAttribute("aria-hidden", "true");
    expect(bgStudent).toHaveClass("pointer-events-none", "z-0");
    unmount();

    pathname.current = "/organizer";
    renderWithClient(
      <AppShell variant="organizer" identity={{ displayName: "HMJ Ekonomi" }}>
        <p>Konten Penyelenggara</p>
      </AppShell>,
    );

    expect(screen.getByTestId("sprout-background")).toBeInTheDocument();
  });

  it("mengecualikan SproutBackground pada dashboard admin", () => {
    pathname.current = "/";
    renderWithClient(
      <AppShell variant="admin" identity={{ displayName: "Super Admin" }}>
        <p>Konten Admin</p>
      </AppShell>,
    );

    expect(screen.queryByTestId("sprout-background")).not.toBeInTheDocument();
  });
});
