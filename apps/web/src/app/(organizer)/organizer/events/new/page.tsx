import type { Metadata } from "next";
import { EventWizardView } from "@/features/organizer-events/components/event-wizard-view";

export const metadata: Metadata = {
  title: "Buat acara",
  description:
    "Susun informasi, jadwal, kuota, dan form pendaftaran acara baru.",
  robots: { index: false, follow: false },
};

/** P-13 (FRONTEND 3.1): wizard buat acara; draf pertama lewat A-25. */
export default function NewOrganizerEventPage() {
  return <EventWizardView />;
}
