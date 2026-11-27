import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * W4-03 DoD: komponen bersama tidak boleh memakai nilai warna heks mentah.
 * Seluruh warna harus berasal dari token `--color-*` di `globals.css`
 * (AGENTS.md 4.4, UIUX 3.1).
 */

const COMPONENT_DIRS = ["shared", "feedback", "ui"];

function componentFiles(): string[] {
  const root = fileURLToPath(new URL(".", import.meta.url));

  return COMPONENT_DIRS.flatMap((dir) =>
    readdirSync(join(root, dir))
      .filter((file) => file.endsWith(".tsx") && !file.includes(".test."))
      .map((file) => join(root, dir, file)),
  );
}

describe("komponen bersama", () => {
  it("tidak memakai warna heks mentah", () => {
    for (const file of componentFiles()) {
      const source = readFileSync(file, "utf8");

      expect(source, file).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });

  it("memakai utilitas token untuk warna", () => {
    const sources = componentFiles().map((file) => readFileSync(file, "utf8"));

    expect(sources.join("\n")).toMatch(/\bbg-surface\b/);
    expect(sources.join("\n")).toMatch(/\btext-text\b/);
  });
});
