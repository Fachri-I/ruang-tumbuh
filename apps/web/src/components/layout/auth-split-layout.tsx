import Link from "next/link";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";

export interface AuthSplitLayoutProps {
  /** `admin` menampilkan penanda host admin (P-18). */
  variant?: "public" | "admin";
  children: ReactNode;
}

/**
 * FRONTEND 5.1: panel merek kiri selebar 50% pada ≥ 1024 px, formulir kanan
 * berlatar kanvas. Di mobile panel diganti header merek ringkas. Dipakai
 * P-03 sampai P-07 dan P-18.
 */
export function AuthSplitLayout({
  variant = "public",
  children,
}: AuthSplitLayoutProps) {
  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-canvas lg:flex-row">
      <aside className="hidden shrink-0 flex-col justify-between bg-primary p-[var(--space-12)] text-on-primary lg:flex lg:w-1/2 xl:p-[var(--space-16)]">
        <Link href="/" className="flex items-center gap-[var(--space-3)]">
          <span
            aria-hidden="true"
            className="flex size-8 items-center justify-center rounded-[var(--radius-md)] bg-surface text-h4 font-bold text-primary"
          >
            R
          </span>
          <span className="text-h3 font-bold tracking-tight">Ruang Tumbuh</span>
        </Link>

        <div className="max-w-md">
          <h2 className="text-[36px] font-extrabold leading-[44px] tracking-[-0.02em]">
            {variant === "admin"
              ? "Kelola verifikasi penyelenggara"
              : "Tumbuh bersama kegiatan kampus"}
          </h2>
        </div>

        <p className="text-small text-on-primary/70">
          {variant === "admin"
            ? "Portal Akses Super Admin"
            : "Platform kegiatan kampus mahasiswa, penyelenggara, dan admin."}
        </p>
      </aside>

      <main
        id="main"
        className="flex flex-1 flex-col items-center justify-start overflow-y-auto bg-canvas p-[var(--space-6)] md:p-[var(--space-8)] lg:justify-center lg:p-[var(--space-12)]"
      >
        <div className="mb-[var(--space-8)] flex w-full max-w-[420px] items-center gap-[var(--space-3)] lg:hidden">
          <span
            aria-hidden="true"
            className="flex size-8 items-center justify-center rounded-[var(--radius-md)] bg-primary text-h4 font-bold text-on-primary"
          >
            R
          </span>
          <Link href="/" className="text-h3 font-bold tracking-tight text-text">
            Ruang Tumbuh
          </Link>
        </div>

        <div className="w-full max-w-[420px]">
          {variant === "admin" ? (
            <p className="mb-[var(--space-3)] inline-flex items-center gap-[var(--space-2)] rounded-[var(--radius-full)] border border-border bg-surface px-[var(--space-3)] py-[var(--space-1)] text-label font-semibold text-text-muted">
              <ShieldCheck
                aria-hidden="true"
                className="size-4 text-primary-ink"
              />
              Host admin
            </p>
          ) : null}
          {children}
        </div>
      </main>
    </div>
  );
}
