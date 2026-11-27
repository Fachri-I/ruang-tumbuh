"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { useLogout } from "@/features/auth/hooks";
import { createPortal } from "react-dom";

/**
 * Kartu "Keluar" P-10 (A-06): konfirmasi sebelum sesi diakhiri.
 * Design-stitch exact match:
 * - Card: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/desktop/index.html`
 * - Modal: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/dialog-keluar/index.html`
 *
 * Menggunakan custom modal (bukan ConfirmDialog) untuk match design-stitch exact:
 * - Backdrop: fixed inset-0 bg-slate-900/50
 * - Dialog: max-w-[480px] rounded-xl p-6 shadow-lg
 * - Buttons: Kembali (secondary), Keluar (danger)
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

  // Render modal as portal to body for proper stacking
  const modal = open ? (
    createPortal(
      <LogoutModal onClose={() => setOpen(false)} onConfirm={handleLogout} />,
      document.body,
    )
  ) : null;

  return (
    <>
      <section
        aria-labelledby="profile-logout-heading"
        className="rounded-xl border border-border bg-surface p-6 shadow-sm flex flex-col gap-6"
      >
        {/* Card Header */}
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-3">
            <LogOut aria-hidden="true" className="size-6 text-danger" strokeWidth={1.75} />
            <div>
              <h2 id="profile-logout-heading" className="text-h3 font-semibold text-text">
                Keluar
              </h2>
              <p className="text-body text-text-muted">
                Keluar dari sesi akun Ruang Tumbuh pada perangkat ini.
              </p>
            </div>
          </div>
        </div>

        {/* Logout Button - Danger style per design-stitch */}
        <Button
          variant="danger"
          className="self-start w-full md:w-auto"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
          disabled={logout.isPending}
          aria-busy={logout.isPending}
        >
          <LogOut aria-hidden="true" className="size-4" />
          <span>Keluar</span>
        </Button>

        {/* Error Alert */}
        {error && (
          <Alert tone="danger" className="w-full md:w-auto">
            {error}
          </Alert>
        )}
      </section>

      {modal}
    </>
  );
}

/** Custom modal matching design-stitch exact */
function LogoutModal({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="w-full max-w-[480px] bg-surface rounded-xl p-6 shadow-[0_20px_25px_-5px_rgba(15,23,42,0.10),0_8px_10px_-6px_rgba(15,23,42,0.06)] flex flex-col gap-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title & Content */}
        <div className="flex flex-col gap-2">
          <h2
            id="modal-title"
            className="text-h2 font-bold text-text"
          >
            Keluar dari akun?
          </h2>
          <p className="text-body text-text-muted">
            Keluar dari sesi akun Ruang Tumbuh pada perangkat ini.
          </p>
        </div>

        {/* Dialog Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            className="min-h-[44px] px-5 rounded-lg font-semibold text-body"
            onClick={onClose}
          >
            Kembali
          </Button>
          <Button
            type="button"
            variant="danger"
            className="min-h-[44px] px-5 rounded-lg font-semibold text-body"
            onClick={onConfirm}
          >
            Keluar
          </Button>
        </div>
      </div>
    </div>
  );
}