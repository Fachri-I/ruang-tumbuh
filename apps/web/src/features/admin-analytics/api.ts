import { apiFetch } from "@/lib/api/client";
import type { DailySignups } from "@/lib/types/contracts";

/**
 * A-42: deret akun baru per hari kalender WIB. `days` hanya 7, 30, atau 90;
 * deret lengkap tanpa celah dan sudah urut naik dari API.
 */
export async function getDailySignups(days: number): Promise<DailySignups> {
  const { data } = await apiFetch<DailySignups>(
    "/admin/analytics/daily-signups",
    { query: { days }, admin: true },
  );

  return data;
}
