import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    exclude: ["dist/**", "node_modules/**"],
    // Uji integrasi memakai satu database PostgreSQL bersama. Menjalankan
    // berkas secara paralel membuat hitungan baseline katalog (A-11)
    // terpengaruh acara dari berkas lain, jadi berkas dijalankan berurutan.
    fileParallelism: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      // W2-15 (BACKEND 14): ambang cakupan inti 85% baris. Modul lain
      // diukur pada W3-12 agar laporan tetap fokus.
      include: [
        "src/modules/auth/**/*.ts",
        "src/modules/organizer-verification/**/*.ts",
        "src/modules/registrations/**/*.ts",
        "src/modules/events/**/*.ts",
      ],
      exclude: ["**/__tests__/**", "**/*.module.ts"],
      thresholds: {
        lines: 85,
      },
    },
  },
});
