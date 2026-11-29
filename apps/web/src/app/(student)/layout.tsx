import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { PwaRegistrar } from "@/features/pwa/components/pwa-registrar";
import { decideStudentAccess } from "@/lib/auth/guards";
import { getSession } from "@/lib/auth/session";

/** Halaman mahasiswa tidak diindeks (FRONTEND 10.2). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * FRONTEND 3.4/4.3: guard layout mahasiswa dan `AppShell` varian mahasiswa
 * (sidebar 260 px, rail 80 px, bottom nav). Email belum terverifikasi tetap
 * boleh masuk (3.5 nomor 1); API menolak pendaftaran acara, bukan halaman ini.
 *
 * Semua halaman mahasiswa menggunakan AppShell. Katalog sekarang inline
 * di dashboard `/student` (tabbed layout), bukan halaman terpisah.
 */
export default async function StudentLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getSession();
  const path = (await headers()).get("x-pathname") ?? "/student";
  const decision = decideStudentAccess(session, path);

  if (decision.action === "redirect") redirect(decision.to);
  if (!session) redirect("/login");

  return (
    <>
      <AppShell
        variant="student"
        identity={{
          displayName: session.displayName,
          email: session.email,
        }}
      >
        {children}
      </AppShell>
      <PwaRegistrar enabled={process.env.NODE_ENV === "production"} />
    </>
  );
}
