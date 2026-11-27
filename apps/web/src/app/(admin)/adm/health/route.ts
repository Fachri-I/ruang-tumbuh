/**
 * `/health` di host admin (FRONTEND 3.2 aturan 1) di-rewrite proxy ke
 * `/adm/health`. Route handler ini hanya menyatakan web hidup; pemeriksaan
 * dependensi tetap milik API (`/api/v1/health`, A-43).
 */
export function GET(): Response {
  return Response.json(
    { data: { status: "ok" } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
