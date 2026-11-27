import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { PwaRegistrar } from "@/features/pwa/components/pwa-registrar";
import { decideOrganizerAccess } from "@/lib/auth/guards";
import { getSession } from "@/lib/auth/session";

/** Halaman penyelenggara tidak diindeks (FRONTEND 10.2). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * FRONTEND 3.4/4.3: guard layout penyelenggara dan `AppShell` varian
 * penyelenggara. Selain `/organizer/verification` dan `/organizer/profile`
 * (D-20), status selain `APPROVED` dialihkan ke P-11.
 */
export default async function OrganizerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getSession();
  const path = (await headers()).get("x-pathname") ?? "/organizer";
  const decision = decideOrganizerAccess(session, path);

  if (decision.action === "redirect") redirect(decision.to);
  if (!session) redirect("/login");

  return (
    <>
      <AppShell
        variant="organizer"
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
