import { apiFetch } from "@/lib/api/client";
import type { OrganizerDashboard } from "@/lib/types/contracts";

/**
 * A-23 (DESIGN_PLAN 3.8.3): empat hitungan dasbor dan lima acara terbaru
 * urut `updated_at DESC`. Hanya penyelenggara `APPROVED` yang boleh memanggil;
 * `403 ORGANIZER_NOT_APPROVED` ditangani pengalihan global ke P-11.
 */
export async function getOrganizerDashboard(): Promise<OrganizerDashboard> {
  const { data } = await apiFetch<OrganizerDashboard>("/organizer/dashboard");

  return data;
}
