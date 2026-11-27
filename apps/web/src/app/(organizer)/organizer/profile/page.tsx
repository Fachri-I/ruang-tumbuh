import type { Metadata } from "next";
import { OrganizerProfileView } from "@/features/organizer-profile/components/organizer-profile-view";

export const metadata: Metadata = {
  title: "Profil penyelenggara",
  description:
    "Kelola identitas organisasi dan kredensial keamanan akun penyelenggara Anda.",
  robots: { index: false, follow: false },
};

/** P-20 (FRONTEND 3.1, D-20): profil dimuat klien lewat A-19. */
export default function OrganizerProfilePage() {
  return <OrganizerProfileView />;
}
