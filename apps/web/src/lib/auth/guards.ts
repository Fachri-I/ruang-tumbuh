import type { Account } from "@ruang-tumbuh/shared";

/**
 * D-20: penyelenggara yang belum `APPROVED` tetap boleh membuka halaman
 * verifikasi dan ubah kata sandi. Rute lain dialihkan ke P-11.
 */
export const ORGANIZER_OPEN_PATHS = [
  "/organizer/verification",
  "/organizer/profile",
] as const;

export type AccessDecision =
  { action: "allow" } | { action: "redirect"; to: string };

/**
 * Cocokkan path beserta query (`x-pathname` memuat path + search) dengan batas
 * segmen, sehingga `/organizer/profile` tidak ikut cocok untuk
 * `/organizer/profile-lain`.
 */
function startsWithRoute(path: string, route: string): boolean {
  if (!path.startsWith(route)) return false;

  const rest = path.slice(route.length);

  return rest === "" || rest.startsWith("/") || rest.startsWith("?");
}

/** `next` hanya diisi bila berupa path absolut same-origin (lihat `safeRedirect`). */
export function loginPath(path: string): string {
  const next = path.startsWith("/") ? path : "/";

  return `/login?next=${encodeURIComponent(next)}`;
}

export function decideStudentAccess(
  session: Account | null,
  path: string,
): AccessDecision {
  if (!session) return { action: "redirect", to: loginPath(path) };
  if (session.accountType !== "STUDENT") {
    return { action: "redirect", to: session.homePath };
  }

  return { action: "allow" };
}

export function decideOrganizerAccess(
  session: Account | null,
  path: string,
): AccessDecision {
  if (!session) return { action: "redirect", to: loginPath(path) };
  if (session.accountType !== "ORGANIZER") {
    return { action: "redirect", to: session.homePath };
  }
  if (
    session.verificationState !== "APPROVED" &&
    !ORGANIZER_OPEN_PATHS.some((open) => startsWithRoute(path, open))
  ) {
    return { action: "redirect", to: "/organizer/verification" };
  }

  return { action: "allow" };
}

export function decideAdminAccess(session: Account | null): AccessDecision {
  if (!session || session.accountType !== "ADMIN") {
    return { action: "redirect", to: "/login" };
  }

  return { action: "allow" };
}
