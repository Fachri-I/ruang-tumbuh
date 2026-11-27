/**
 * Menyalakan server MSW pada runtime Node.js ketika `NEXT_PUBLIC_API_MOCKING=enabled`
 * agar `serverFetch` pada Server Component (katalog, detail acara, dll.) tetap
 * dilayani mock API tanpa memerlukan backend aktif di localhost:4000.
 */
export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PUBLIC_API_MOCKING === "enabled"
  ) {
    const globalStore = globalThis as Record<string, unknown>;
    const key = "__rt_msw_node_started__";
    if (!globalStore[key]) {
      const { server } = await import("./mocks/server");
      server.listen({ onUnhandledFrame: "bypass" });
      globalStore[key] = true;
    }
  }
}
