import type { Metadata } from "next";
import { VerifyEmailView } from "@/features/auth/components/verify-email-view";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Verifikasi email",
  robots: { index: false, follow: false },
};

interface VerifyEmailPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

function firstValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;

  return value ?? null;
}

/**
 * P-05 (FRONTEND 3.1): publik, tanpa guard. Sesi dibaca agar penyelenggara
 * yang sudah login dapat langsung menuju P-11 setelah verifikasi berhasil.
 * Token dibaca di server lalu dibuang dari URL oleh `VerifyEmailView` (S-05).
 */
export default async function VerifyEmailPage({
  searchParams,
}: VerifyEmailPageProps) {
  const params = await searchParams;
  const session = await getSession();
  const token = firstValue(params.token);
  const email = firstValue(params.email)?.trim() ?? "";
  const sessionAccountType =
    session?.accountType === "STUDENT" || session?.accountType === "ORGANIZER"
      ? session.accountType
      : null;

  return (
    <VerifyEmailView
      initialToken={token}
      initialEmail={email}
      sessionAccountType={sessionAccountType}
    />
  );
}
