/**
 * Daftar domain publik gratis yang dilarang untuk registrasi penyelenggara (D-17).
 * Domain selain daftar ini lolos validasi otomatis; keabsahan institusinya
 * ditentukan lewat verifikasi dokumen manual (3.8.5 A-02).
 */
export const BLOCKED_ORGANIZER_EMAIL_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "yahoo.co.id",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "icloud.com",
  "mail.com",
  "protonmail.com",
  "proton.me",
  "zoho.com",
  "yandex.com",
  "aol.com",
  "gmx.com",
] as const;

export type BlockedOrganizerEmailDomain =
  (typeof BLOCKED_ORGANIZER_EMAIL_DOMAINS)[number];

/**
 * Mengembalikan `false` hanya bila domain termasuk penyedia email publik
 * yang diblokir atau format email tidak terbaca. Domain lain (termasuk
 * `ac.id`, `sch.id`, dan domain kampus lain) lolos.
 */
export function isAllowedOrganizerEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");

  if (atIndex <= 0 || atIndex === normalized.length - 1) {
    return false;
  }

  const domain = normalized.slice(atIndex + 1);
  return !BLOCKED_ORGANIZER_EMAIL_DOMAINS.includes(
    domain as BlockedOrganizerEmailDomain,
  );
}

/**
 * Domain `ac.id` dan subdomainnya dianggap tervalidasi otomatis (PRD 5.5).
 */
export function isAutoValidatedDomain(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === normalized.length - 1) {
    return false;
  }
  const domain = normalized.slice(atIndex + 1);
  return domain === "ac.id" || domain.endsWith(".ac.id");
}
