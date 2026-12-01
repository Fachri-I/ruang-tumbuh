"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Shared bottom navigation for student pages (mobile).
 * Matches design-stitch exactly for consistency across all student pages.
 */
export function StudentBottomNav() {
  const pathname = usePathname() ?? "/";

  // More explicit matching to avoid double-highlight issues
  const isRegistrations = pathname === "/student/registrations" || pathname.startsWith("/student/registrations/");
  const isKatalog = pathname === "/student/katalog" || pathname.startsWith("/student/katalog/") || pathname === "/student";
  const isProfile = pathname === "/student/profile" || pathname.startsWith("/student/profile/");

  const baseLink =
    "flex flex-col items-center justify-center min-h-[44px] gap-0.5 transition-all duration-200 active:scale-95";
  const activeClass = "text-primary-ink";
  const inactiveClass = "text-text-muted hover:text-text";

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl shadow-[0_-4px_16px_rgba(15,23,42,0.04)] md:hidden print:hidden"
      aria-label="Navigasi utama mahasiswa"
    >
      <div className="h-14 px-margin grid grid-cols-3">
        <Link
          href="/student/registrations"
          aria-current={isRegistrations ? "page" : undefined}
          className={`${baseLink} ${isRegistrations ? activeClass : inactiveClass}`}
        >
          <span
            className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${
              isRegistrations ? "scale-110" : ""
            }`}
          >
            confirmation_number
          </span>
          <span className="font-micro text-micro font-semibold">
            Pendaftaran Saya
          </span>
        </Link>
        <Link
          href="/student/katalog"
          aria-current={isKatalog ? "page" : undefined}
          className={`${baseLink} ${isKatalog ? activeClass : inactiveClass}`}
        >
          <span
            className={`material-symbols-outlined text-[22px] transition-transform duration-200 ${
              isKatalog ? "scale-110" : ""
            }`}
          >
            explore
          </span>
          <span className="font-micro text-micro font-semibold">Katalog</span>
        </Link>
        <Link
          href="/student/profile"
          aria-current={isProfile ? "page" : undefined}
          className={`${baseLink} ${isProfile ? activeClass : inactiveClass}`}
        >
          <span
            className={`material-symbols-outlined text-[22px] transition-transform duration-200 ${
              isProfile ? "scale-110" : ""
            }`}
          >
            person
          </span>
          <span className="font-micro text-micro font-semibold">Profil</span>
        </Link>
      </div>
    </nav>
  );
}