import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * W4-01 DoD: token `globals.css` identik dengan UIUX 3.4. Uji ini membandingkan
 * blok `@theme static` dengan salinan nilai `:root` UIUX apa adanya sehingga
 * perubahan nama/nilai token langsung gagal.
 */

const css = readFileSync(
  new URL("../app/globals.css", import.meta.url),
  "utf8",
);

function block(selector: string): string {
  const start = css.indexOf(selector);

  if (start === -1) {
    throw new Error(`Blok ${selector} tidak ditemukan di globals.css.`);
  }

  const open = css.indexOf("{", start);

  if (open === -1) {
    throw new Error(`Blok ${selector} tidak memiliki kurung kurawal.`);
  }

  let depth = 0;

  for (let index = open; index < css.length; index += 1) {
    const character = css[index];

    if (character === "{") depth += 1;
    if (character === "}") {
      depth -= 1;

      if (depth === 0) return css.slice(open + 1, index);
    }
  }

  throw new Error(`Blok ${selector} tidak tertutup.`);
}

function declarations(source: string): Record<string, string> {
  const result: Record<string, string> = {};

  for (const match of source.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    const name = match[1];
    const value = match[2];

    if (!name || !value) continue;

    result[name] = value.replace(/\s+/g, " ").trim();
  }

  return result;
}

/** Salinan persis UIUX 3.4, ditambah pasangan line-height dan breakpoint. */
const UIUX_TOKENS: Record<string, string> = {
  // Warna: brand
  "color-primary": "#2563EB",
  "color-primary-container": "#2563EB",
  "color-primary-hover": "#1D4ED8",
  "color-primary-soft": "#EFF6FF",
  "color-primary-ink": "#1D4ED8",
  "color-on-primary": "#FFFFFF",
  // Warna: permukaan dan teks
  "color-canvas": "#F8FAFC",
  "color-surface": "#FFFFFF",
  "color-border": "#E2E8F0",
  "color-border-strong": "#CBD5E1",
  "color-text": "#0F172A",
  "color-text-muted": "#475569",
  "color-text-subtle": "#64748B",
  // Warna: status
  "color-success-ink": "#047857",
  "color-success-bg": "#ECFDF5",
  "color-success-border": "#A7F3D0",
  "color-warning-ink": "#B45309",
  "color-warning-bg": "#FFFBEB",
  "color-warning-border": "#FDE68A",
  "color-danger": "#B91C1C",
  "color-danger-hover": "#991B1B",
  "color-danger-ink": "#B91C1C",
  "color-danger-bg": "#FEF2F2",
  "color-danger-border": "#FECACA",
  "color-info-ink": "#0369A1",
  "color-info-bg": "#F0F9FF",
  "color-info-border": "#BAE6FD",
  // Warna: kategori acara
  "color-cat-seminar-ink": "#1D4ED8",
  "color-cat-seminar-bg": "#DBEAFE",
  "color-cat-seminar-from": "#2563EB",
  "color-cat-seminar-to": "#1E40AF",
  "color-cat-workshop-ink": "#7E22CE",
  "color-cat-workshop-bg": "#F3E8FF",
  "color-cat-workshop-from": "#9333EA",
  "color-cat-workshop-to": "#6B21A8",
  "color-cat-kepanitiaan-ink": "#C2410C",
  "color-cat-kepanitiaan-bg": "#FFEDD5",
  "color-cat-kepanitiaan-from": "#C2410C",
  "color-cat-kepanitiaan-to": "#9A3412",
  "color-cat-lainnya-ink": "#334155",
  "color-cat-lainnya-bg": "#E2E8F0",
  "color-cat-lainnya-from": "#475569",
  "color-cat-lainnya-to": "#1E293B",
  // Tipografi (satu-satunya penyesuaian: var(--font-jakarta) di depan)
  "font-sans":
    'var(--font-jakarta), system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  "font-material-symbols": 'var(--font-material-symbols), "Material Symbols Outlined"',
  "text-display": "36px",
  "leading-display": "44px",
  "text-h1": "28px",
  "leading-h1": "36px",
  "text-h2": "24px",
  "leading-h2": "32px",
  "text-h3": "20px",
  "leading-h3": "28px",
  "text-h4": "16px",
  "leading-h4": "24px",
  "text-body-lg": "16px",
  "leading-body-lg": "24px",
  "text-body": "14px",
  "leading-body": "20px",
  "text-small": "13px",
  "leading-small": "18px",
  "text-label": "12px",
  "leading-label": "16px",
  "text-micro": "11px",
  "leading-micro": "14px",
  // Spacing
  "space-1": "4px",
  "space-2": "8px",
  "space-3": "12px",
  "space-4": "16px",
  "space-6": "24px",
  "space-8": "32px",
  "space-12": "48px",
  gutter: "16px",
  "page-margin": "16px",
  // Radius
  "radius-sm": "4px",
  "radius-md": "8px",
  "radius-lg": "12px",
  "radius-xl": "16px",
  "radius-full": "9999px",
  // Shadow
  "shadow-sm":
    "0 1px 3px 0 rgba(15,23,42,.04), 0 1px 2px -1px rgba(15,23,42,.03)",
  "shadow-md":
    "0 10px 15px -3px rgba(15,23,42,.06), 0 4px 6px -4px rgba(15,23,42,.04)",
  "shadow-lg":
    "0 20px 25px -5px rgba(15,23,42,.10), 0 8px 10px -6px rgba(15,23,42,.06)",
  "focus-ring": "0 0 0 2px #FFFFFF, 0 0 0 4px #2563EB",
  // Layout
  "sidebar-width": "260px",
  "rail-width": "80px",
  "header-height": "64px",
  "touch-target": "44px",
  "content-max": "1200px",
  // Pasangan tinggi baris (FRONTEND 4.1)
  "text-display--line-height": "var(--leading-display)",
  "text-h1--line-height": "var(--leading-h1)",
  "text-h2--line-height": "var(--leading-h2)",
  "text-h3--line-height": "var(--leading-h3)",
  "text-h4--line-height": "var(--leading-h4)",
  "text-body-lg--line-height": "var(--leading-body-lg)",
  "text-body--line-height": "var(--leading-body)",
  "text-small--line-height": "var(--leading-small)",
  "text-label--line-height": "var(--leading-label)",
  "text-micro--line-height": "var(--leading-micro)",
  // Breakpoint (UIUX 3.3)
  "breakpoint-sm": "640px",
  "breakpoint-md": "768px",
  "breakpoint-lg": "1024px",
  "breakpoint-xl": "1280px",
};

describe("globals.css", () => {
  it("menyalin token UIUX 3.4 tanpa mengubah nama atau nilai", () => {
    expect(declarations(block("@theme static"))).toEqual(UIUX_TOKENS);
  });

  it("menimpa gutter dan page-margin pada 768px", () => {
    expect(css).toMatch(
      /@media \(min-width: 768px\) \{\s*:root \{\s*--gutter: 24px;\s*--page-margin: 32px;\s*\}\s*\}/,
    );
  });

  it("memetakan variabel shadcn ke token kita, bukan token paralel", () => {
    const inline = declarations(block("@theme inline"));

    expect(inline).toMatchObject({
      "color-background": "var(--color-canvas)",
      "color-foreground": "var(--color-text)",
      "color-card": "var(--color-surface)",
      "color-primary-foreground": "var(--color-on-primary)",
      "color-secondary": "var(--color-primary-soft)",
      "color-muted": "var(--color-canvas)",
      "color-muted-foreground": "var(--color-text-muted)",
      "color-destructive": "var(--color-danger)",
      "color-input": "var(--color-border-strong)",
      "color-ring": "var(--color-primary)",
    });

    const aliasMarker = "/* Nama variabel yang dibaca komponen shadcn";
    const aliasStart = css.indexOf(aliasMarker);

    expect(aliasStart).toBeGreaterThan(-1);

    const aliases = declarations(css.slice(aliasStart));

    expect(aliases).toMatchObject({
      background: "var(--color-canvas)",
      foreground: "var(--color-text)",
      primary: "var(--color-primary)",
      "primary-foreground": "var(--color-on-primary)",
      border: "var(--color-border)",
      input: "var(--color-border-strong)",
      ring: "var(--color-primary)",
      radius: "var(--radius-lg)",
    });
  });

  it("tidak menyimpan warna heks mentah di luar @theme static", () => {
    const outsideTheme = css.replace(block("@theme static"), "");

    expect(outsideTheme).not.toMatch(/#[0-9a-f]{3,8}/i);
  });
});
