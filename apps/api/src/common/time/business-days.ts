/**
 * WIB = UTC+7 tanpa DST. Seluruh perhitungan hari kerja dilakukan pada
 * "jam dinding" WIB agar batas hari mengikuti kalender Indonesia (D-18).
 */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Menghitung batas "terlambat" pengajuan verifikasi (A-38): waktu `now`
 * dikurangi `businessDays` hari kerja Senin-Jumat WIB. Libur nasional tidak
 * diperhitungkan (`[PERLU KONFIRMASI]` D-18). Jam dan menit dipertahankan.
 *
 * `created_at < overdueCutoff(now)` berarti pengajuan `PENDING` sudah
 * melewati batas 2 hari kerja.
 */
export function overdueCutoff(now: Date, businessDays = 2): Date {
  if (!Number.isInteger(businessDays) || businessDays < 0) {
    throw new RangeError("businessDays harus bilangan bulat >= 0.");
  }

  // Geser ke WIB, lalu pakai komponen UTC sebagai representasi jam dinding.
  const local = new Date(now.getTime() + WIB_OFFSET_MS);
  let remaining = businessDays;

  while (remaining > 0) {
    local.setUTCDate(local.getUTCDate() - 1);
    const dayOfWeek = local.getUTCDay(); // 0 Minggu, 6 Sabtu
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      remaining -= 1;
    }
  }

  return new Date(local.getTime() - WIB_OFFSET_MS);
}
