import type { MetadataRoute } from "next";
import { buildManifest } from "@/lib/pwa/manifest";

/** `/manifest.webmanifest` (FRONTEND 10.3). */
export default function manifest(): MetadataRoute.Manifest {
  return buildManifest();
}
