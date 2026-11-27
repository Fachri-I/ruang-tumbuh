import { describe, expect, it } from "vitest";
import { buildManifest } from "./manifest";

describe("buildManifest", () => {
  it("mengikuti spesifikasi manifest FRONTEND 10.3", () => {
    const manifest = buildManifest();

    expect(manifest.name).toBe("Ruang Tumbuh");
    expect(manifest.short_name).toBe("Ruang Tumbuh");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.lang).toBe("id");
    expect(manifest.theme_color).toBe("#2563EB");
    expect(manifest.background_color).toBe("#F8FAFC");
  });

  it("menyediakan ikon 192, 512, dan satu ikon maskable", () => {
    const icons = buildManifest().icons ?? [];

    expect(icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          src: "/icons/icon-192.png",
          sizes: "192x192",
        }),
        expect.objectContaining({
          src: "/icons/icon-512.png",
          sizes: "512x512",
        }),
        expect.objectContaining({
          src: "/icons/maskable-512.png",
          sizes: "512x512",
          purpose: "maskable",
        }),
      ]),
    );
  });
});
