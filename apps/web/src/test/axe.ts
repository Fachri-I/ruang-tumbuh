import axe from "axe-core";

/**
 * Dua lebar uji QA W4-12 (FRONTEND 11.3): 375 px (mobile) dan 1280 px
 * (desktop). jsdom tidak menghitung layout, jadi lebar hanya mengubah
 * `window.innerWidth`; pohon DOM yang diuji tetap sama.
 */
export const A11Y_VIEWPORTS = [375, 1280] as const;

export type A11yViewport = (typeof A11Y_VIEWPORTS)[number];

const SERIOUS_IMPACTS = new Set(["serious", "critical"]);

/**
 * Aturan WCAG 2.0/2.1 level A dan AA. Kontras warna dimatikan karena jsdom
 * tidak menghitung warna terpakai maupun layout; pemeriksaan kontras pada
 * lebar 375/1280 yang sesungguhnya dijalankan Playwright di W6-03.
 */
const RUN_OPTIONS: axe.RunOptions = {
  runOnly: {
    type: "tag",
    values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
  },
  rules: {
    "color-contrast": { enabled: false },
  },
};

/** Menyetel lebar viewport tiruan lalu memicu `resize` seperti peramban. */
export function setViewportWidth(width: A11yViewport): void {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, "outerWidth", {
    configurable: true,
    value: width,
  });
  window.dispatchEvent(new Event("resize"));
}

/** Mengembalikan pelanggaran `serious`/`critical` saja (DoD W4-12). */
export async function seriousViolations(
  container: HTMLElement,
): Promise<axe.Result[]> {
  const results = await axe.run(container, RUN_OPTIONS);

  return results.violations.filter((violation) =>
    SERIOUS_IMPACTS.has(violation.impact ?? ""),
  );
}

/**
 * Gagal dengan ringkasan yang menyebut aturan, dampak, dan target CSS agar
 * perbaikan tidak perlu membuka objek hasil axe satu per satu.
 */
export async function expectNoSeriousViolations(
  container: HTMLElement,
): Promise<void> {
  const violations = await seriousViolations(container);

  if (violations.length === 0) return;

  const summary = violations
    .map((violation) => {
      const targets = violation.nodes
        .flatMap((node) => node.target.map(String))
        .join(", ");

      return `- ${violation.id} (${violation.impact}): ${violation.help} [${targets}]`;
    })
    .join("\n");

  throw new Error(`Pelanggaran aksesibilitas serius:\n${summary}`);
}
