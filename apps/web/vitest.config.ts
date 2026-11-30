import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  // `tsconfig` memakai `jsx: preserve` untuk Next; Oxc (transform Vite 8)
  // perlu diarahkan ke runtime otomatis agar tes komponen `.tsx` berjalan.
  oxc: {
    jsx: { runtime: "automatic" },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
    // Suite berjalan dengan puluhan worker paralel; beri ruang agar uji
    // komponen yang menunggu MSW tidak gagal karena beban mesin sesaat.
    testTimeout: 15_000,
    env: {
      // MSW di Node memerlukan URL absolut; di browser nilai ini kosong
      // sehingga request relatif ke origin web.
      NEXT_PUBLIC_API_BASE_URL: "http://localhost:4000",
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary"],
      include: ["src/components/**", "src/features/**", "src/lib/**"],
      exclude: ["src/**/*.test.{ts,tsx}"],
      // Ambang QA W4-12 untuk komponen, fitur, dan utilitas; halaman server
      // (`src/app`) diuji lewat build dan verifikasi runtime.
      thresholds: {
        lines: 85,
        statements: 85,
        branches: 80,
        functions: 80,
      },
    },
  },
});
