import type { Metadata } from "next";
import { OrganizerEventsView } from "@/features/organizer-events/components/organizer-events-view";

export const metadata: Metadata = {
  title: "Acara saya",
  description: "Kelola acara, pendaftar, dan status publikasi organisasi Anda.",
  robots: { index: false, follow: false },
};

/** P-12 (FRONTEND 3.1): daftar acara dimuat klien lewat A-24. */
export default function OrganizerEventsPage() {
  return <OrganizerEventsView />;
}
