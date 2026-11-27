import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { SystemMessage } from "@/components/feedback/system-message";
import { SystemReloadButton } from "@/components/feedback/system-actions";

export const metadata: Metadata = {
  title: "Anda sedang offline",
  robots: { index: false, follow: false },
};

/**
 * Halaman cadangan navigasi gagal (FRONTEND 10.3). Halaman ini diprecache
 * Serwist dan ditampilkan oleh fallback service worker saat offline.
 */
export default function OfflinePage() {
  return (
    <SystemMessage
      icon={<WifiOff className="size-6" strokeWidth={1.5} />}
      title="Anda sedang offline"
      description="Periksa koneksi internet Anda, lalu muat ulang halaman."
    >
      <SystemReloadButton label="Coba lagi" />
    </SystemMessage>
  );
}
