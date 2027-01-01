/**
 * The front page holds nothing that goes wrong by being left alone.
 *
 * It said `v0.2 published` through a run of later releases, because a version
 * written in prose is changed by nobody: the release changes the manifests. So
 * the page names none, and points at what the registry says.
 *
 * And what it links is there. A picture that moved is a broken image at the top
 * of the first page anybody sees, and nothing else in the tree reads it.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const page = readFileSync(join(ROOT, "README.md"), "utf8");

/** What the page points at inside the repository, without its anchor. */
const targets = [
  ...page.matchAll(/\]\(([^)\s]+)\)/g),
  ...page.matchAll(/(?:src|srcset|href)="([^"]+)"/g),
]
  .map((found) => (found[1] ?? "").split("#")[0] ?? "")
  .filter((target) => target !== "" && !/^[a-z]+:/.test(target));

describe("the front page", () => {
  it("names no release of its own", () => {
    expect(page.match(/\bv?0\.\d+(?:\.\d+)?\b/g) ?? []).toEqual([]);
  });

  it("links only what is there", () => {
    expect(targets.length).toBeGreaterThan(10);
    expect(targets.filter((target) => !existsSync(join(ROOT, target)))).toEqual([]);
  });

  it("shows the panel, in both themes", () => {
    const shown = targets.filter((target) => target.startsWith("docs/images/"));

    expect(shown).toContain("docs/images/dashboard.webp");
    expect(shown).toContain("docs/images/dashboard-dark.webp");
  });

  it("leads to the film, which GitHub does not play from a file of the repository", () => {
    expect(page).toMatch(
      /<a href="https:\/\/nangui\.github\.io\/perch\/#video">\s*<img [^>]*src="docs\/images\/video\.webp"/,
    );
    const landing = readFileSync(
      join(ROOT, "docs/.vitepress/theme/Landing.vue"),
      "utf8",
    );
    expect(landing).toContain('id="video"');
  });

  it("leaves no picture in the folder that nothing shows", () => {
    const kept = readdirSync(join(ROOT, "docs", "images"))
      .filter((name) => !name.startsWith("."))
      .map((name) => `docs/images/${name}`);

    expect(kept.filter((path) => !targets.includes(path))).toEqual([]);
  });
});
