import { apiFetch } from "@/lib/api/client";
import type { OrganizerProfile } from "@/lib/types/contracts";

/**
 * A-19 (DESIGN_PLAN 3.8.3): profil penyelenggara pemanggil. Terbuka untuk
 * status verifikasi apa pun (D-20); nama dan email hanya diubah admin.
 */
export async function getOrganizerProfile(): Promise<OrganizerProfile> {
  const { data } = await apiFetch<OrganizerProfile>("/organizer/profile");

  return data;
}
