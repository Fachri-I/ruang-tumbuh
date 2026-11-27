"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/feedback/alert";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { useLogout } from "@/features/auth/hooks";

/**
 * Kartu "Keluar" P-10 (A-06): konfirmasi sebelum sesi diakhiri. `useLogout`
 * membuang seluruh cache lalu kembali ke katalog setelah cookie dihapus API.
 */
export function LogoutCard() {
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogout() {
    setError(null);

    try {
      await logout.mutateAsync();
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Gagal keluar. Periksa koneksi lalu coba lagi.",
      );
    }
  }

  return (
    <section
      aria-labelledby="profile-logout-heading"
      className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
    >
      <h2
        id="profile-logout-heading"
        className="text-h3 font-bold tracking-tight text-text"
      >
        Keluar
      </h2>

      <p className="mt-[var(--space-2)] text-body text-text-muted">
        Keluar dari sesi akun Ruang Tumbuh pada perangkat ini.
      </p>

      {error ? (
        <div className="mt-[var(--space-4)]">
          <Alert tone="danger">{error}</Alert>
        </div>
      ) : null}

      <Button
        variant="danger-outline"
        className="mt-[var(--space-4)]"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        <LogOut aria-hidden="true" className="size-4" />
        Keluar
      </Button>

      <ConfirmDialog
        open={open}
        title="Keluar dari akun?"
        description="Keluar dari sesi akun Ruang Tumbuh pada perangkat ini."
        confirmLabel="Keluar"
        tone="danger"
        onConfirm={handleLogout}
        onClose={() => setOpen(false)}
      />
    </section>
  );
}
