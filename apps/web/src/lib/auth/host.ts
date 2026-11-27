export type HostKind = "public" | "admin";

/**
 * Host efektif request. Di belakang reverse proxy, `x-forwarded-host` memuat
 * Host asli; nilai bisa berisi daftar dipisah koma (proxy berlapis), jadi
 * entri pertama yang dipakai. Port dan titik akhir dibuang agar
 * `admin.localhost:3000` tetap cocok dengan `ADMIN_HOST`.
 */
export function requestHost(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-host");
  const source = forwarded ?? headers.get("host") ?? "";
  const raw = source.split(",")[0] ?? "";
  const normalized = raw.trim().toLowerCase();

  return normalized.replace(/:\d+$/, "").replace(/\.$/, "");
}

export function resolveHostKind(host: string, adminHost: string): HostKind {
  const normalizedAdmin = adminHost.trim().toLowerCase();

  return host === normalizedAdmin.replace(/:\d+$/, "").replace(/\.$/, "")
    ? "admin"
    : "public";
}
