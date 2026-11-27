/**
 * Query `?page=` katalog. Nilai tidak sah (huruf, nol, negatif, pecahan)
 * jatuh ke halaman 1 agar tautan lama tidak menghasilkan galat.
 */
export function parseCatalogPage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;

  if (!raw) return 1;

  const parsed = Number(raw);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}
