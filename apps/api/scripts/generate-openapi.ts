import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildOpenApiDocument } from "../src/docs/openapi.builder.js";
import { openApiManifest } from "../src/docs/openapi.manifest.js";

/**
 * Menulis `docs/openapi.json` dari manifest kontrak. Dipakai FE untuk
 * membangkitkan tipe klien dan untuk dibuka di Swagger Editor/Insomnia.
 * Jalankan dengan `pnpm --filter @ruang-tumbuh/api openapi:generate`.
 */
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const target = resolve(scriptDirectory, "../../../docs/openapi.json");
const document = buildOpenApiDocument();

await writeFile(target, `${JSON.stringify(document, null, 2)}\n`, "utf8");

console.log(
  `Spesifikasi OpenAPI ditulis ke ${target} (${openApiManifest.length} operasi).`,
);
