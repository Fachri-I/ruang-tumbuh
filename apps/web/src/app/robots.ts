import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { requestHost, resolveHostKind } from "@/lib/auth/host";
import { getServerEnv } from "@/lib/env";
import { buildRobots } from "@/lib/seo/robots";

/**
 * `/robots.txt` sadar host (FRONTEND 10.2). `headers()` membuat route ini
 * dinamis sehingga host publik dan host admin mendapat aturan berbeda.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const env = getServerEnv();
  const host = requestHost(await headers());

  return buildRobots({
    isAdminHost: resolveHostKind(host, env.ADMIN_HOST) === "admin",
    siteUrl: env.WEB_URL,
  });
}
