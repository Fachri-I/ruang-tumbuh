import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/features/admin-shell/components/admin-shell";
import { decideAdminAccess } from "@/lib/auth/guards";
import { getAdminSession } from "@/lib/auth/session";

/**
 * Host admin tidak diindeks dan tidak menautkan manifest PWA (FRONTEND 10.2,
 * S-06). Proxy juga menjawab 404 untuk `/manifest.webmanifest` dan `/sw.js`.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  manifest: null,
};

/**
 * FRONTEND 3.4: guard layout host admin. Proxy sudah menolak request tanpa
 * cookie admin, tetapi keputusan akhir tetap memakai `GET /admin/auth/me`.
 */
export default async function AdminGuardedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getAdminSession();
  const decision = decideAdminAccess(session);

  if (decision.action === "redirect") redirect(decision.to);
  if (!session) redirect("/login");

  return <AdminShell displayName={session.displayName}>{children}</AdminShell>;
}
