// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { OrganizerChangePasswordCard } from "./organizer-change-password-card";
import { useChangePassword } from "@/features/auth/hooks";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode } from "react";

// Mock the hook
vi.mock("@/features/auth/hooks", () => ({
  useChangePassword: vi.fn(),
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

describe("OrganizerChangePasswordCard (P-20)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMutateAsync.mockReset();
    vi.mocked(useChangePassword).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useChangePassword>);
  });

  it("merender form dengan tiga input kata sandi", () => {
    renderWithProviders(<OrganizerChangePasswordCard />);

    expect(screen.getByRole("heading", { name: "Ubah kata sandi" })).toBeInTheDocument();
    expect(screen.getByLabelText("Kata sandi lama")).toBeInTheDocument();
    expect(screen.getByLabelText("Kata sandi baru")).toBeInTheDocument();
    expect(screen.getByLabelText("Konfirmasi kata sandi")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Simpan kata sandi/i })).toBeInTheDocument();
  });

  it("menampilkan toggle visibility untuk setiap input", () => {
    renderWithProviders(<OrganizerChangePasswordCard />);

    const toggles = screen.getAllByLabelText("Tampilkan kata sandi");
    expect(toggles.length).toBe(3);
  });

  it("mengubah tipe input saat toggle diklik", () => {
    renderWithProviders(<OrganizerChangePasswordCard />);

    // Use first toggle (for Kata sandi lama)
    const oldInput = screen.getByLabelText("Kata sandi lama");
    const toggles = screen.getAllByLabelText("Tampilkan kata sandi");
    const oldToggle = toggles[0]!;

    expect(oldInput).toHaveAttribute("type", "password");

    fireEvent.click(oldToggle);
    expect(oldInput).toHaveAttribute("type", "text");
    expect(oldToggle).toHaveAttribute("aria-label", "Sembunyikan kata sandi");

    fireEvent.click(oldToggle);
    expect(oldInput).toHaveAttribute("type", "password");
  });

  it("menampilkan validasi error saat field kosong", async () => {
    renderWithProviders(<OrganizerChangePasswordCard />);

    // Touch each field first (onBlur mode validates on blur, but submit validates all)
    const currentPasswordInput = screen.getByLabelText("Kata sandi lama");
    const newPasswordInput = screen.getByLabelText("Kata sandi baru");
    const confirmPasswordInput = screen.getByLabelText("Konfirmasi kata sandi");

    fireEvent.focus(currentPasswordInput);
    fireEvent.blur(currentPasswordInput);
    fireEvent.focus(newPasswordInput);
    fireEvent.blur(newPasswordInput);
    fireEvent.focus(confirmPasswordInput);
    fireEvent.blur(confirmPasswordInput);

    const submitBtn = screen.getByRole("button", { name: /Simpan kata sandi/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("Kata sandi saat ini wajib diisi")).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText("Kata sandi minimal 8 karakter")).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText("Konfirmasi kata sandi wajib diisi")).toBeInTheDocument();
    });
  });

  it("menampilkan error validasi panjang minimal", async () => {
    renderWithProviders(<OrganizerChangePasswordCard />);

    fireEvent.change(screen.getByLabelText("Kata sandi baru"), { target: { value: "short" } });
    fireEvent.change(screen.getByLabelText("Konfirmasi kata sandi"), { target: { value: "short" } });

    const submitBtn = screen.getByRole("button", { name: /Simpan kata sandi/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("Kata sandi minimal 8 karakter")).toBeInTheDocument();
    });
  });

  it("menampilkan error saat konfirmasi tidak cocok", async () => {
    renderWithProviders(<OrganizerChangePasswordCard />);

    fireEvent.change(screen.getByLabelText("Kata sandi lama"), { target: { value: "OldPass123!" } });
    fireEvent.change(screen.getByLabelText("Kata sandi baru"), { target: { value: "NewPass123!" } });
    fireEvent.change(screen.getByLabelText("Konfirmasi kata sandi"), { target: { value: "Different123!" } });

    const submitBtn = screen.getByRole("button", { name: /Simpan kata sandi/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("Konfirmasi kata sandi tidak cocok")).toBeInTheDocument();
    });
  });

  it("memanggil mutateAsync dengan data yang benar saat submit valid", async () => {
    renderWithProviders(<OrganizerChangePasswordCard />);

    fireEvent.change(screen.getByLabelText("Kata sandi lama"), { target: { value: "OldPass123!" } });
    fireEvent.change(screen.getByLabelText("Kata sandi baru"), { target: { value: "NewPass123!" } });
    fireEvent.change(screen.getByLabelText("Konfirmasi kata sandi"), { target: { value: "NewPass123!" } });

    const submitBtn = screen.getByRole("button", { name: /Simpan kata sandi/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        currentPassword: "OldPass123!",
        newPassword: "NewPass123!",
      });
    });
  });

  it("menampilkan loading state saat submit", async () => {
    let resolveMutation: (value: void) => void;
    const mutationPromise = new Promise<void>((resolve) => {
      resolveMutation = resolve;
    });
    mockMutateAsync.mockReturnValue(mutationPromise);

    renderWithProviders(<OrganizerChangePasswordCard />);

    fireEvent.change(screen.getByLabelText("Kata sandi lama"), { target: { value: "OldPass123!" } });
    fireEvent.change(screen.getByLabelText("Kata sandi baru"), { target: { value: "NewPass123!" } });
    fireEvent.change(screen.getByLabelText("Konfirmasi kata sandi"), { target: { value: "NewPass123!" } });

    const submitBtn = screen.getByRole("button", { name: /Simpan kata sandi/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Menyimpan.../i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Menyimpan.../i })).toBeDisabled();
    });

    resolveMutation!();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Simpan kata sandi/i })).toBeInTheDocument();
    });
  });

  it("menampilkan ikon Lock pada heading", () => {
    renderWithProviders(<OrganizerChangePasswordCard />);

    // The heading area has a lock icon inside a colored container div
    const heading = screen.getByRole("heading", { name: "Ubah kata sandi" });
    const lockContainer = heading.parentElement?.parentElement;
    expect(lockContainer).toBeInTheDocument();
    const lockIcon = lockContainer?.querySelector("svg.lucide-lock");
    expect(lockIcon).toBeInTheDocument();
  });

  it("menampilkan success notice setelah mengubah kata sandi", async () => {
    mockMutateAsync.mockResolvedValue(undefined);

    renderWithProviders(<OrganizerChangePasswordCard />);

    fireEvent.change(screen.getByLabelText("Kata sandi lama"), { target: { value: "OldPass123!" } });
    fireEvent.change(screen.getByLabelText("Kata sandi baru"), { target: { value: "NewPass123!" } });
    fireEvent.change(screen.getByLabelText("Konfirmasi kata sandi"), { target: { value: "NewPass123!" } });

    const submitBtn = screen.getByRole("button", { name: /Simpan kata sandi/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("Kata sandi berhasil diubah. Sesi lain telah diakhiri.")).toBeInTheDocument();
    });
  });
});