"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { useLogout, useSession } from "@/features/auth/hooks";
import { cn } from "@/lib/utils";

/** Inisial avatar dari `displayName` (maksimal dua huruf). */
function initials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] : "";

  return `${first}${last}`.toUpperCase();
}

/**
 * Menu *disclosure* ringan: tombol `aria-expanded`/`aria-controls`, panel
 * tertutup saat klik di luar atau Escape, dan fokus kembali ke tombol.
 */
function useDisclosureMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return { open, setOpen, containerRef, triggerRef };
}

/**
 * Header publik P-01/P-02 (FRONTEND 5.1). Halaman publik dirender ISR,
 * sehingga sesi dibaca klien lewat A-07 (`useSession`): tamu melihat
 * tautan navigasi (Jelajah/Kegiatan/Tentang Kami) dan Masuk/Daftar,
 * pengguna login melihat tautan utama dan menu avatar dengan Keluar (A-06).
 * Acuan visual: `docs/design-stitch/mahasiswa/P-01_katalog/desktop/screen.png`
 * dan `mobile-375/screen.png`.
 * 
 * PERUBAHAN: Port persis dari design-stitch:
 * - Logo background: bg-[#2563EB] (explisit)
 * - Nav link "Jelajah" aktif: aria-current="page" + text-[#1D4ED8]
 * - Button Masuk: min-h-[44px] px-4 rounded-lg text-sm font-semibold text-[#1D4ED8] hover:bg-primary-soft
 * - Button Daftar: min-h-[44px] px-5 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] shadow-sm
 */
export function PublicHeader() {
  const session = useSession();
  const logout = useLogout();
  const guestMenu = useDisclosureMenu();
  const accountMenu = useDisclosureMenu();
  const pathname = usePathname();

  const account = session.data ?? null;
  const homeLabel =
    account?.accountType === "STUDENT" ? "Pendaftaran Saya" : "Dasbor";

  function handleLogout() {
    accountMenu.setOpen(false);
    logout.mutate();
  }

  const navLinks = [
    { href: "/", label: "Katalog Acara" },
    { href: "/tentang-kami", label: "Tentang Kami" },
    { href: "/bantuan", label: "Bantuan" },
  ] as const;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-16 bg-surface border-b border-border shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <div className="h-full max-w-[1200px] mx-auto px-4 md:px-6 lg:px-8 flex items-center justify-between">
        <Link
          href="/"
          aria-label="Ruang Tumbuh — beranda"
          className="flex items-center gap-3 select-none"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white font-bold text-lg shadow-sm"
          >
            R
          </span>
          <span className="text-lg md:text-xl font-bold text-[#0F172A] tracking-tight">
            Ruang Tumbuh
          </span>
        </Link>

        {/* Navigasi desktop: Katalog Acara / Tentang Kami / Bantuan */}
        <nav className="hidden md:flex items-center gap-8" aria-label="Navigasi utama">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.label}
                href={link.href}
                className={cn(
                  "text-sm font-medium transition-colors",
                  isActive
                    ? "font-semibold text-[#1D4ED8]"
                    : "text-text-muted hover:text-text"
                )}
                aria-current={isActive ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {session.isPending ? (
          <div role="status" aria-live="polite">
            <span className="sr-only">Memuat sesi…</span>
            <div aria-hidden="true" className="flex items-center gap-3">
              <div className="h-11 w-24 animate-pulse rounded-[var(--radius-lg)] bg-border" />
              <div className="size-11 animate-pulse rounded-[var(--radius-full)] bg-border" />
            </div>
          </div>
        ) : account ? (
          <div className="flex items-center gap-[var(--space-2)]">
            <Link
              href={account.homePath}
              className="hidden rounded-[var(--radius-lg)] px-[var(--space-3)] py-[var(--space-2)] text-small font-semibold text-primary-ink hover:bg-primary-soft md:inline-flex"
            >
              {homeLabel}
            </Link>

            <div ref={accountMenu.containerRef} className="relative">
              <button
                ref={accountMenu.triggerRef}
                type="button"
                aria-label={`Menu akun ${account.displayName}`}
                aria-expanded={accountMenu.open}
                aria-controls="public-account-menu"
                onClick={() => accountMenu.setOpen((value) => !value)}
                className="flex size-11 items-center justify-center rounded-[var(--radius-full)] bg-primary-soft text-small font-bold text-primary-ink hover:bg-primary-soft/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {initials(account.displayName)}
              </button>

              {accountMenu.open ? (
                <div
                  id="public-account-menu"
                  className="absolute top-14 right-0 w-60 rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-2)] shadow-lg"
                >
                  <p className="truncate px-[var(--space-3)] py-[var(--space-2)] text-small font-semibold text-text">
                    {account.displayName}
                  </p>
                  <Link
                    href={account.homePath}
                    onClick={() => accountMenu.setOpen(false)}
                    className="flex min-h-11 items-center rounded-[var(--radius-lg)] px-[var(--space-3)] text-small font-medium text-text hover:bg-canvas"
                  >
                    {homeLabel}
                  </Link>
                  {account.accountType === "STUDENT" ? (
                    <Link
                      href="/student/profile"
                      onClick={() => accountMenu.setOpen(false)}
                      className="flex min-h-11 items-center rounded-[var(--radius-lg)] px-[var(--space-3)] text-small font-medium text-text hover:bg-canvas"
                    >
                      Profil
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={logout.isPending}
                    className="flex min-h-11 w-full items-center gap-[var(--space-2)] rounded-[var(--radius-lg)] px-[var(--space-3)] text-small font-medium text-danger-ink hover:bg-danger-bg disabled:cursor-not-allowed disabled:text-text-subtle"
                  >
                    <LogOut aria-hidden="true" className="size-4" />
                    {logout.isPending ? "Keluar…" : "Keluar"}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            {/* Tombol desktop: Masuk / Daftar - persis design-stitch */}
            <div className="hidden items-center gap-3 md:flex">
              <Link
                href="/login"
                className="min-h-[44px] px-4 rounded-lg flex items-center justify-center text-sm font-semibold text-[#1D4ED8] hover:bg-primary-soft transition-colors"
              >
                Masuk
              </Link>
              <Link
                href="/signup"
                className="min-h-[44px] px-5 rounded-lg flex items-center justify-center text-sm font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors shadow-sm"
              >
                Daftar
              </Link>
            </div>

            {/* Mobile menu trigger */}
            <div ref={guestMenu.containerRef} className="relative md:hidden">
              <button
                ref={guestMenu.triggerRef}
                type="button"
                aria-label={guestMenu.open ? "Tutup menu" : "Buka menu"}
                aria-expanded={guestMenu.open}
                aria-controls="public-guest-menu"
                onClick={() => guestMenu.setOpen((value) => !value)}
                className="w-11 h-11 flex items-center justify-center rounded-lg text-text hover:bg-canvas transition-colors"
              >
                {guestMenu.open ? (
                  <X aria-hidden="true" className="size-5" />
                ) : (
                  <Menu aria-hidden="true" className="size-5" />
                )}
              </button>

              {guestMenu.open ? (
                <div
                  id="public-guest-menu"
                  className="absolute top-14 right-0 w-64 bg-surface border border-border rounded-xl shadow-lg p-4 flex flex-col gap-3 z-50"
                >
                  {/* Navigasi mobile: Katalog Acara / Tentang Kami / Bantuan */}
                  <nav className="flex flex-col gap-2 pb-3 border-b border-border" aria-label="Navigasi utama">
                    {navLinks.map((link) => {
                      const isActive = pathname === link.href;
                      return (
                        <Link
                          key={link.label}
                          href={link.href}
                          onClick={() => guestMenu.setOpen(false)}
                          className={cn(
                            "text-sm py-1 transition-colors",
                            isActive
                              ? "font-semibold text-[#1D4ED8]"
                              : "font-medium text-text-muted hover:text-text"
                          )}
                          aria-current={isActive ? "page" : undefined}
                        >
                          {link.label}
                        </Link>
                      );
                    })}
                  </nav>

                  {/* Tombol mobile: Masuk / Daftar - persis design-stitch */}
                  <Link
                    href="/login"
                    onClick={() => guestMenu.setOpen(false)}
                    className="min-h-[44px] px-4 rounded-lg flex items-center justify-center text-sm font-semibold text-[#1D4ED8] hover:bg-primary-soft transition-colors w-full"
                  >
                    Masuk
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => guestMenu.setOpen(false)}
                    className="min-h-[44px] px-5 rounded-xl flex items-center justify-center text-sm font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors shadow-sm w-full"
                  >
                    Daftar
                  </Link>
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
    </header>
  );
}