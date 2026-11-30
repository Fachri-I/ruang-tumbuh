// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { OrganizerLogoutCard } from "./organizer-logout-card";
import { useLogout } from "@/features/auth/hooks";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode } from "react";

// Mock the hook
vi.mock("@/features/auth/hooks", () => ({
  useLogout: vi.fn(),
}));

const mockMutateAsync = vi.fn();

function renderWithProviders(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>
  );
}

describe("OrganizerLogoutCard (P-20)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMutateAsync.mockReset();
    vi.mocked(useLogout).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useLogout>);
  });

  it("merender kartu logout dengan tombol Keluar", () => {
    renderWithProviders(<OrganizerLogoutCard />);

    expect(screen.getByRole("heading", { name: "Keluar" })).toBeInTheDocument();
    expect(screen.getByText("Akhiri sesi ini dari peramban Anda.")).toBeInTheDocument();
    // The main logout button
    expect(screen.getByRole("button", { name: /^Keluar$/ })).toBeInTheDocument();
  });

  it("membuka modal konfirmasi saat tombol Keluar diklik", async () => {
    renderWithProviders(<OrganizerLogoutCard />);

    const logoutBtn = screen.getByRole("button", { name: /^Keluar$/ });
    fireEvent.click(logoutBtn);

    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: "Keluar dari akun?" })).toBeInTheDocument();
    });

    expect(screen.getByText("Keluar dari akun?")).toBeInTheDocument();
    expect(screen.getByText("Anda harus masuk kembali untuk mengelola acara dan melihat pendaftar.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kembali" })).toBeInTheDocument();
    // Confirm button inside dialog
    const dialog = screen.getByRole("dialog", { name: "Keluar dari akun?" });
    expect(within(dialog).getByRole("button", { name: "Keluar" })).toBeInTheDocument();
  });

  it("menutup modal saat tombol Kembali diklik", async () => {
    renderWithProviders(<OrganizerLogoutCard />);

    const logoutBtn = screen.getByRole("button", { name: /^Keluar$/ });
    fireEvent.click(logoutBtn);

    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: "Keluar dari akun?" })).toBeInTheDocument();
    });

    const backBtn = screen.getByRole("button", { name: "Kembali" });
    fireEvent.click(backBtn);

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Keluar dari akun?" })).not.toBeInTheDocument();
    });
  });

  it("memanggil logout API saat konfirmasi Keluar di modal diklik", async () => {
    mockMutateAsync.mockResolvedValue(undefined);

    renderWithProviders(<OrganizerLogoutCard />);

    const logoutBtn = screen.getByRole("button", { name: /^Keluar$/ });
    fireEvent.click(logoutBtn);

    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: "Keluar dari akun?" })).toBeInTheDocument();
    });

    // Find the confirm button within the dialog
    const dialog = screen.getByRole("dialog", { name: "Keluar dari akun?" });
    const confirmBtn = within(dialog).getByRole("button", { name: "Keluar" });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalled();
    });
  });

  it("menonaktifkan tombol Keluar utama saat loading (isPending=true)", () => {
    // Mock isPending = true
    vi.mocked(useLogout).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: true,
    } as unknown as ReturnType<typeof useLogout>);

    renderWithProviders(<OrganizerLogoutCard />);

    // The main button should be disabled when isPending is true
    const mainBtn = screen.getByRole("button", { name: /^Keluar$/ });
    expect(mainBtn).toBeDisabled();
  });

  it("memiliki ikon LogOut pada heading", () => {
    renderWithProviders(<OrganizerLogoutCard />);

    // The heading area has a log-out icon inside a colored container div
    const heading = screen.getByRole("heading", { name: "Keluar" });
    const cardSection = heading.closest("section");
    expect(cardSection).toBeInTheDocument();
    const iconContainer = cardSection?.querySelector("div.w-12");
    expect(iconContainer).toBeInTheDocument();
    const logOutIcon = iconContainer?.querySelector("svg.lucide-log-out");
    expect(logOutIcon).toBeInTheDocument();
  });

  it("memiliki ikon LogOut pada tombol utama", () => {
    renderWithProviders(<OrganizerLogoutCard />);

    // The main button has a log-out icon
    const mainBtn = screen.getByRole("button", { name: /^Keluar$/ });
    const logOutIcon = mainBtn.querySelector("svg.lucide-log-out");
    expect(logOutIcon).toBeInTheDocument();
  });

  it("memiliki ikon LogOut di modal", async () => {
    renderWithProviders(<OrganizerLogoutCard />);

    const logoutBtn = screen.getByRole("button", { name: /^Keluar$/ });
    fireEvent.click(logoutBtn);

    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: "Keluar dari akun?" })).toBeInTheDocument();
    });

    // The modal has a log-out icon in a circle container
    const dialog = screen.getByRole("dialog", { name: "Keluar dari akun?" });
    const modalContent = within(dialog).getByRole("heading", { name: "Keluar dari akun?" }).parentElement?.parentElement;
    expect(modalContent).toBeInTheDocument();
    const iconContainer = modalContent?.querySelector("div.w-10");
    expect(iconContainer).toBeInTheDocument();
    const modalLogOutIcon = iconContainer?.querySelector("svg.lucide-log-out");
    expect(modalLogOutIcon).toBeInTheDocument();
  });
});