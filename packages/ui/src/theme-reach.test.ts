/**
 * A theme reaches every rule from wherever it is allowed to be written.
 *
 * A custom property holding a `var()` is resolved on the element that declares
 * it and inherited from there already resolved. The panel's rules once read an
 * alias, `--perch-colors-surface: var(--perch-surface)`, declared on the root:
 * `data-perch-theme="dark"` on `<body>`, which is what the guide shows,
 * darkened the page behind white tables. So a rule reads the published name
 * itself, and no second name is declared for it.
 *
 * jsdom resolves neither a cascade layer nor an inherited `var()`, so this
 * reads the sheet.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SHEET = readFileSync(join(import.meta.dirname, "atlas.css"), "utf8");

describe("a theme", () => {
  it("is not kept out by a second name for a token", () => {
    const aliases = [...SHEET.matchAll(/^\s*(--[\w-]+):\s*var\(--[\w-]+\);/gm)].map(
      (found) => found[1],
    );

    expect(aliases, "resolved where it is declared, not where it is read").toEqual([]);
  });

  it("is read by the rules under the name it is published by", () => {
    expect(SHEET).toContain("background-color: var(--perch-surface)");
    // Tailwind's own spelling, which is what a theme outside `inline` compiles
    // to and what nobody writing a panel theme would think to override.
    expect(SHEET).not.toMatch(/var\(--(?:color|text|font|radius|spacing|tw)-/);
  });

  it("wins without a fight, because the tokens carry no specificity", () => {
    const holders = [...SHEET.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter((rule) => (rule[2] ?? "").includes("--perch-surface:"))
      .map((rule) => (rule[1] ?? "").trim());

    // The light ramp and the dark one.
    expect(holders).toHaveLength(2);
    for (const holder of holders) {
      expect(holder).toMatch(/^(?::where\([^)]*\)(?:,\s*)?)+$/);
    }
  });
});
