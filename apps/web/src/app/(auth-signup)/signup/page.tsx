import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupView } from "@/features/auth/components/signup-view";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Daftar akun",
  description:
    "Buat akun mahasiswa atau penyelenggara untuk menemukan dan mengelola kegiatan kampus.",
};

/**
 * P-03 (FRONTEND 3.1): publik, tamu saja. Pengguna yang sudah login langsung
 * diarahkan ke `homePath` akunnya.
 */
export default async function SignupPage() {
  const session = await getSession();

  if (session) redirect(session.homePath);

  return <SignupView />;
}
