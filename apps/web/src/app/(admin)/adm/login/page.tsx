import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthSplitLayout } from "@/components/layout/auth-split-layout";
import { AdminLoginView } from "@/features/admin-auth/components/admin-login-view";
import { getAdminSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Masuk admin",
  description: "Portal akses Super Admin Ruang Tumbuh.",
  robots: { index: false, follow: false },
  manifest: null,
};

/**
 * P-18 (FRONTEND 3.1): hanya host admin, tamu saja. Proxy mengarahkan
 * `/login` ke folder fisik ini; admin yang sudah masuk langsung ke P-17.
 */
export default async function AdminLoginPage() {
  const session = await getAdminSession();

  if (session) redirect("/");

  return (
    <AuthSplitLayout variant="admin">
      <AdminLoginView />
    </AuthSplitLayout>
  );
}
