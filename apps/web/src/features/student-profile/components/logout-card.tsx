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
 * - Mobile: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/mobile-375/index.html`
 * - Modal: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/dialog-keluar/index.html`
 *
 * Menggunakan custom modal (bukan ConfirmDialog) untuk match design-stitch exact:
 * - Backdrop: fixed inset-0 bg-slate-900/50
 * - Dialog: max-w-[480px] rounded-xl p-6 shadow-lg
 * - Buttons: Kembali (secondary), Keluar (danger)
 */
interface LogoutCardProps {
  mobile?: boolean;
}

export function LogoutCard({ mobile = false }: LogoutCardProps) {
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

  if (mobile) {
    return (
      <>
        <section
          aria-labelledby="profile-logout-heading"
          className="bg-surface rounded-xl p-4 shadow-sm space-y-4"
        >
          <div className="space-y-1">
            <h2 id="profile-logout-heading" className="font-h4 text-h4 text-text font-semibold">
              Keluar
            </h2>
            <p className="font-body text-body text-text-muted">
              Keluar dari sesi akun Ruang Tumbuh pada perangkat ini.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setOpen(true);
            }}
            className="w-full h-11 bg-surface text-danger rounded-lg font-h4 text-h4 font-semibold shadow-[inset_0_0_0_1px_#B91C1C] hover:bg-danger-bg active:bg-danger-border transition-colors duration-150 flex items-center justify-center gap-2"
            disabled={logout.isPending}
          >
            <svg
              className="w-4 h-4 text-danger"
              fill="none"
              stroke="currentColor"
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width={1.5}
              viewBox="0 0 24 24"
              aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" x2="9" y1="12" y2="12" />
            </svg>
            <span>Keluar</span>
          </button>

          {/* Error Alert */}
          {error && (
            <Alert tone="danger" className="w-full">
              {error}
            </Alert>
          )}
        </section>

        {modal}
      </>
    );
  }

  // Desktop layout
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
              <h2 id="profile-logout-heading" className="text-[20px] leading-[28px] font-semibold text-[#0F172A]">
                Keluar
              </h2>
              <p className="text-[14px] leading-[20px] text-[#475569]">
                Keluar dari sesi akun Ruang Tumbuh pada perangkat ini.
              </p>
            </div>
          </div>
        </div>

        {/* Logout Button - Danger style per design-stitch */}
        <button
          type="button"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
          className="bg-white border border-[#B91C1C] text-[#B91C1C] hover:bg-[#FEF2F2] min-h-[44px] px-6 rounded-lg font-semibold text-[14px] inline-flex items-center gap-2 transition-colors cursor-pointer shadow-sm focus:outline-none focus:ring-2 focus:ring-[#B91C1C]/20"
          disabled={logout.isPending}
        >
          <LogOut aria-hidden="true" className="w-4 h-4 text-[#B91C1C] shrink-0" strokeWidth={2} />
          <span>Keluar</span>
        </button>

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
            className="font-h2 text-h2 text-text font-bold"
          >
            Keluar dari akun?
          </h2>
          <p className="font-body text-body text-text-muted">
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
