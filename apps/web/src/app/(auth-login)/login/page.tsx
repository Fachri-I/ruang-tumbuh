import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginView } from "@/features/auth/components/login-view";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Masuk",
  description:
    "Masuk ke Ruang Tumbuh untuk mendaftar kegiatan atau mengelola acara organisasi Anda.",
};

interface LoginPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

function firstValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;

  return value ?? null;
}

/**
 * P-04 (FRONTEND 3.1): publik, tamu saja. Pengguna yang sudah login langsung
 * diarahkan ke `homePath` akunnya. `next` dan `reason` hanya diteruskan ke
 * `LoginView`; validasi `next` dilakukan `safeRedirect` saat login berhasil.
 */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getSession();

  if (session) redirect(session.homePath);

  const params = await searchParams;

  return (
    <LoginView
      next={firstValue(params.next)}
      reason={firstValue(params.reason)}
    />
  );
}
