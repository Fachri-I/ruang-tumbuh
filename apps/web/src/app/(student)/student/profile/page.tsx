import type { Metadata } from "next";
import { ProfileView } from "@/features/student-profile/components/profile-view";

export const metadata: Metadata = {
  title: "Profil",
  description: "Kelola data diri dan keamanan akun mahasiswa Anda.",
  robots: { index: false, follow: false },
};

/** P-10 (FRONTEND 3.1): profil dimuat klien lewat A-13. */
export default function ProfilePage() {
  return <ProfileView />;
}
