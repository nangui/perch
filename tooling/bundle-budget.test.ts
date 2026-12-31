/**
 * The budget: main bundle under 250 KB gzip, measured in CI, blocking.
 *
 * The panel bundle carries React, ReactDOM, Radix and the renderer, because
 * they are bundled rather than left for a browser to resolve as bare
 * specifiers. That decision is only affordable while this number holds, and
 * reopening it starts with this test failing with no split left to make.
 *
 * The manifest is checked alongside, because a budget met by a file nobody
 * serves proves nothing.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DIST = join(ROOT, "packages", "ui", "dist");
const MANIFEST = join(DIST, "manifest.json");

/** Gzip, since that is what crosses the wire. */
const BUDGET_BYTES = 250 * 1024;

interface Manifest {
  readonly manifestVersion: number;
  readonly entries: Record<string, string>;
  readonly chunks: readonly string[];
}

/** Read once. The run's own setup has already guaranteed it is there. */
const manifest = JSON.parse(readFileSync(MANIFEST, "utf8")) as Manifest;

const gzipped = (file: string): number =>
  gzipSync(readFileSync(join(DIST, file))).length;

describe("the panel bundle", () => {
  it("names files that exist", () => {
    for (const [logical, file] of Object.entries(manifest.entries)) {
      expect(
        existsSync(join(DIST, file)),
        `${logical} names ${file}, which is absent`,
      ).toBe(true);
    }
  });

  it("leaves no panel file the manifest does not name", () => {
    // Hashed names accumulate: every build writes a new one and nothing removes
    // the last. `files: ["dist"]` would publish the lot. The package's `build`
    // script clears dist first, and this is what says so if it ever stops.
    // The chunks count as named: the panel serves what the manifest lists, and
    // a chunk left out of it is a 404 in the middle of a form rather than dead
    // weight in the package.
    const named = new Set([...Object.values(manifest.entries), ...manifest.chunks]);
    const stale = readdirSync(DIST).filter(
      (f) => f.startsWith("panel-") && !named.has(f),
    );
    expect(stale, `${stale.join(", ")} would ship as dead weight`).toEqual([]);
  });

  it("names hashed files, so the cache can be immutable", () => {
    // An unhashed name served with a long max-age is a stale panel nobody can
    // flush. The hash is what makes the header safe.
    for (const file of Object.values(manifest.entries)) {
      expect(file, `${file} carries no content hash`).toMatch(
        /^panel-[\w-]{8}\.(js|css)$/,
      );
    }
  });

  it(`keeps the main bundle under ${String(BUDGET_BYTES / 1024)} KB gzip`, () => {
    const js = manifest.entries["panel.js"];
    expect(js, "the manifest names no panel.js").toBeDefined();
    const size = gzipped(js!);

    expect(
      size,
      `panel.js is ${(size / 1024).toFixed(1)} KB gzip (${String(statSync(join(DIST, js!)).size)} B raw), ` +
        `against a ${String(BUDGET_BYTES / 1024)} KB budget. Bundling reopens if no split brings it back.`,
    ).toBeLessThan(BUDGET_BYTES);
  });

  it("keeps the editor out of the bundle every page loads", () => {
    // 121 KB gzip of ProseMirror against a 250 KB budget: bundled in, the
    // editor would spend half of it on the pages that have no editor. The
    // split is a dynamic import and nothing else, so one static import
    // anywhere undoes it silently — this is what says so.
    const entry = readFileSync(join(DIST, manifest.entries["panel.js"]!), "utf8");

    for (const trace of ["prosemirror", "tiptap", "EditorState"]) {
      expect(
        entry.includes(trace),
        `panel.js carries ${trace}, so the editor is no longer in a chunk of its own`,
      ).toBe(false);
    }

    // And it is somewhere: a split that dropped the editor entirely would pass
    // the line above and leave every rich editor on the panel blank.
    const chunks = manifest.chunks.map((file) =>
      readFileSync(join(DIST, file), "utf8"),
    );
    expect(
      chunks.some((chunk) => chunk.includes("prosemirror")),
      "no chunk carries the editor at all",
    ).toBe(true);
  });

  it("keeps the calendar out of the bundle every page loads", () => {
    // The same split as the editor's and for the same arithmetic: a date grid
    // is a state machine, and most pages have no date on them. Held the same
    // way too, because a dynamic import is all that separates the two and one
    // static import anywhere turns it back into weight everybody carries.
    const entry = readFileSync(join(DIST, manifest.entries["panel.js"]!), "utf8");

    expect(
      entry.includes("date-picker"),
      "panel.js carries the date grid, so it is no longer in a chunk of its own",
    ).toBe(false);

    // And somewhere, so that a split which dropped it outright does not pass
    // the line above with every calendar on the panel left empty.
    const chunks = manifest.chunks.map((file) =>
      readFileSync(join(DIST, file), "utf8"),
    );
    expect(
      chunks.some((chunk) => chunk.includes("date-picker")),
      "no chunk carries the date grid at all",
    ).toBe(true);
  });

  it("keeps the charts out of the bundle every page loads, and small", () => {
    // Fetched by a page with a chart on it and by no other. The ceiling is the
    // one the choice was made under: past it, the panel has written a charting
    // library of its own and would have done better to take one.
    const holds = (file: string): boolean =>
      readFileSync(join(DIST, file), "utf8").includes("perch-chart__slice");

    expect(holds(manifest.entries["panel.js"]!)).toBe(false);
    const [chunk, ...others] = manifest.chunks.filter(holds);
    expect(chunk, "no chunk carries the charts at all").toBeDefined();
    expect(others).toEqual([]);
    expect(gzipped(chunk!)).toBeLessThan(40 * 1024);
  });

  it("keeps the library entry free of the panel's weight", () => {
    // The two outputs exist so that neither pays for the other. If React ever
    // leaks into the library build, this is what says so.
    const library = readFileSync(join(DIST, "index.js"), "utf8");
    expect(library, "the library entry must keep React external").toMatch(
      /from\s*"react"/,
    );
  });
});
