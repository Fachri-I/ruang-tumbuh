"use client";

import { useState, useEffect } from "react";
import { Alert } from "@/components/feedback/alert";
import { ApiError } from "@/lib/api/errors";
import { useLogout } from "@/features/auth/hooks";
import { createPortal } from "react-dom";
import { LogOut } from "lucide-react";

/**
 * Kartu "Keluar" P-20 (A-06) untuk penyelenggara: konfirmasi sebelum sesi diakhiri.
 * Design-stitch exact match: docs/design-stitch/penyelenggara/P-20_profil-penyelenggara/desktop/index.html
 *
 * Card: bg-surface rounded-2xl p-[var(--space-6)] shadow-sm border border-danger-border flex flex-col md:flex-row md:items-center justify-between gap-[var(--space-6)]
 * Button: min-h-[44px] px-5 bg-surface border border-danger text-danger hover:bg-danger hover:text-white rounded-xl font-body font-semibold text-body transition-colors inline-flex items-center justify-center cursor-pointer active:scale-[0.98] self-start md:self-auto shadow-xs
 */
export function OrganizerLogoutCard() {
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
      <OrganizerLogoutModal onClose={() => setOpen(false)} onConfirm={handleLogout} isOpen={open} />,
      document.body,
    )
  ) : null;

  return (
    <>
      <section
        aria-labelledby="profile-logout-heading"
        className="bg-white rounded-xl p-4 lg:p-5 shadow-sm border border-[#E2E8F0] flex flex-col gap-4 transition-all hover:shadow-md"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center text-[#B91C1C] shrink-0">
            <LogOut aria-hidden="true" className="w-5 h-5 text-[#B91C1C]" />
          </div>
          <div className="flex flex-col gap-0.5">
            <h2
              id="profile-logout-heading"
              className="text-[15px] font-semibold text-[#0F172A]"
            >
              Keluar
            </h2>
            <p className="text-[12px] text-[#64748B]">
              Akhiri sesi akun pada perangkat ini.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
          className="w-full h-11 px-4 bg-white border border-[#B91C1C] text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg font-semibold text-[14px] transition-all inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={logout.isPending}
        >
          <LogOut aria-hidden="true" className="w-4 h-4" />
          Keluar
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

/** Custom modal matching design-stitch exact for P-20 */
function OrganizerLogoutModal({
  onClose,
  onConfirm,
  isOpen,
}: {
  onClose: () => void;
  onConfirm: () => void;
  isOpen: boolean;
}) {
  // Handle escape key and body scroll lock
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      onClose();
    }
  };

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm transition-opacity duration-200 ${
        isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
      }`}
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onKeyDown={handleKeyDown}
    >
      <div
        className={`w-full max-w-[480px] bg-surface rounded-2xl p-6 shadow-xl border border-border flex flex-col gap-[var(--space-6)] transition-transform duration-200 ${
          isOpen ? "scale-100" : "scale-95"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-2">
          <div className="w-10 h-10 rounded-full bg-danger-bg flex items-center justify-center text-danger mb-1">
            <LogOut aria-hidden="true" className="size-6" />
          </div>
          <h3 id="modal-title" className="font-h3 text-h3 font-bold text-[#0F172A]">
            Keluar dari akun?
          </h3>
          <p className="font-body text-body text-text-muted leading-relaxed">
            Anda harus masuk kembali untuk mengelola acara dan melihat pendaftar.
          </p>
        </div>
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            className="min-h-[44px] px-5 bg-surface border border-border-strong text-text-muted hover:text-on-surface hover:bg-canvas rounded-xl font-body font-semibold text-body transition-colors cursor-pointer"
            onClick={onClose}
          >
            Kembali
          </button>
          <button
            type="button"
            className="min-h-[44px] px-5 bg-danger text-white hover:bg-danger-hover rounded-xl font-body font-semibold text-body transition-colors cursor-pointer shadow-sm"
            onClick={onConfirm}
          >
            Keluar
          </button>
        </div>
      </div>
    </div>
  );
}