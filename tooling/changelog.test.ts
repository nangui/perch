/**
 * What the release writes down, and under which heading.
 *
 * A minor is allowed to break before 1.0, and most of them only add. A reader
 * deciding whether to upgrade looks for the heading that says something will
 * stop working, so it has to hold that and nothing else.
 */
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRIPT = resolve("scripts/changelog.mjs");

interface Note {
  readonly summary: string;
  readonly type?: "patch" | "minor" | "major";
  readonly names?: readonly string[];
}

let at: string;
beforeEach(() => {
  at = mkdtempSync(join(tmpdir(), "perch-changelog-"));
  for (const dir of [".changeset", "bin", "packages/core"]) {
    mkdirSync(join(at, dir), { recursive: true });
  }
  writeFileSync(join(at, "packages/core/package.json"), '{"name":"@perchjs/core"}');
});
afterEach(() => {
  rmSync(at, { recursive: true });
});

/** The script over some notes, with Changesets' own answer written for it. */
function release(
  notes: readonly Note[],
  version = "0.8.0",
): { readonly status: number | null; readonly said: string; readonly written: string } {
  for (const [index] of notes.entries()) {
    writeFileSync(join(at, ".changeset", `${String(index)}.md`), "");
  }
  writeFileSync(
    join(at, "answer.json"),
    JSON.stringify({
      releases: [{ name: "@perchjs/core", newVersion: version }],
      changesets: notes.map(({ summary, type = "minor", names = ["core"] }, index) => ({
        id: String(index),
        summary,
        releases: names.map((name) => ({ name: `@perchjs/${name}`, type })),
      })),
    }),
  );
  const pnpm = join(at, "bin/pnpm");
  writeFileSync(
    pnpm,
    '#!/bin/sh\nfor last; do :; done\ncp answer.json "${last#--output=}"\n',
  );
  chmodSync(pnpm, 0o755);
  writeFileSync(join(at, "CHANGELOG.md"), "# Changelog\n\n## 0.7.0 — before\n\nkept\n");

  const run = spawnSync(process.execPath, [SCRIPT], {
    cwd: at,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${join(at, "bin")}${delimiter}${process.env["PATH"] ?? ""}`,
    },
  });
  return {
    status: run.status,
    said: run.stderr,
    written: readFileSync(join(at, "CHANGELOG.md"), "utf8"),
  };
}

/** What a release says, from its own heading to the one before it. */
const entry = (written: string): string =>
  written.slice(written.indexOf("\n### ") + 1, written.indexOf("\n## 0.7.0"));

describe("the changelog of a release", () => {
  it("files what a minor adds as added", () => {
    const { written } = release([{ summary: "A filter by a relation." }]);
    expect(entry(written)).toBe("### Added\n\n- **core** — A filter by a relation.\n");
    expect(written).toContain("## 0.7.0 — before\n\nkept\n");
  });

  it("files apart the paragraph that says what breaks", () => {
    const { written } = release([
      {
        names: ["core", "nest"],
        summary:
          "`ExportAction` exports\nthe list.\n\nBreaking: a time zone that does not\nexist stops the boot.",
      },
      { type: "patch", summary: "A link no longer answers 500." },
    ]);
    expect(entry(written)).toBe(
      [
        "### Breaking",
        "",
        "- **core, nest** — A time zone that does not exist stops the boot.",
        "",
        "### Added",
        "",
        "- **core, nest** — `ExportAction` exports the list.",
        "",
        "### Fixed",
        "",
        "- **core** — A link no longer answers 500.",
        "",
      ].join("\n"),
    );
  });

  it("writes nothing under a heading a note has nothing for", () => {
    const { written } = release([{ summary: "Breaking: `old()` is gone." }]);
    expect(entry(written)).toBe("### Breaking\n\n- **core** — `old()` is gone.\n");
  });

  it("refuses a patch that breaks, which an install would take by itself", () => {
    const { status, said, written } = release([
      { type: "patch", summary: "Breaking: `old()` is gone." },
    ]);
    expect(status).toBe(1);
    expect(said).toContain("minor");
    expect(written).not.toContain("0.8.0");
  });

  it("refuses a minor that breaks once there is a major to put it in", () => {
    const note = { summary: "Breaking: `old()` is gone." };
    expect(release([note], "1.1.0").status).toBe(1);
    expect(release([{ ...note, type: "major" }], "2.0.0").status).toBe(0);
  });

  it("reads a whole major as breaking", () => {
    const { written } = release([{ type: "major", summary: "All new." }], "2.0.0");
    expect(entry(written)).toBe("### Breaking\n\n- **core** — All new.\n");
  });
});

/**
 * The guide and the notes, held together.
 *
 * Nothing can tell that a change breaks somebody except the person making it,
 * and they say so in two places: the page that says what to do, and the note
 * that becomes the changelog. One without the other is a mark forgotten.
 */
it("breaks in the pending notes exactly where the upgrade guide says so", () => {
  const { version } = JSON.parse(
    readFileSync("packages/core/package.json", "utf8"),
  ) as { version: string };
  const [major = 0, minor = 0] = version.split(".").map(Number);
  const next = `${String(major)}.${String(minor)} to ${String(major)}.${String(minor + 1)}`;
  const told = readFileSync("docs/guide/upgrade.md", "utf8").includes(`\n## ${next}\n`);

  const marked = readdirSync(".changeset")
    .filter((name) => name.endsWith(".md") && name !== "README.md")
    .filter((name) =>
      /^Breaking: /m.test(readFileSync(join(".changeset", name), "utf8")),
    );
  expect(
    marked.length > 0,
    told
      ? `docs/guide/upgrade.md has "${next}" and no pending note has a "Breaking: " paragraph`
      : `${marked.join(", ")} breaks something and docs/guide/upgrade.md has no "${next}"`,
  ).toBe(told);
});
