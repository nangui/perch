/**
 * Folds the pending changesets into the root CHANGELOG.md.
 *
 * ADR 0008 §4 wants one changelog at the root; Changesets writes one per package,
 * so `changelog` is `false` in its config and this runs in its place. It must run
 * *before* `changeset version`, which consumes the changeset files — hence the
 * order in `release:version`.
 *
 * The version comes from `changeset status` rather than being computed here.
 * Under the `fixed` group a bump on one package bumps all six, and reproducing
 * that rule would mean owning a copy of it that can drift.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const CHANGELOG = "CHANGELOG.md";
const HEADER = `# Changelog

All notable changes to Perch. The seven \`@perchjs/*\` packages share this file and
this version number — they are released together ([ADR 0008](docs/adr/0008-versioning-policy.md)).

Up to 0.7.0, everything a minor brought is under **Breaking**, additions included. The
[upgrade guide](docs/guide/upgrade.md) says what each of them asks of you.
`;

/**
 * `changeset status` exits 1 when packages changed with no changeset to cover
 * them, which is the ordinary "nothing to release yet" case rather than a
 * failure. Counting the pending files first keeps that case out of the error
 * path — and stops a Node stack trace standing in for a sentence.
 */
function pending() {
  return readdirSync(".changeset").filter(
    (name) => name.endsWith(".md") && name !== "README.md",
  );
}

function status() {
  const file = join(mkdtempSync(join(tmpdir(), "perch-release-")), "status.json");
  try {
    execFileSync("pnpm", ["exec", "changeset", "status", `--output=${file}`], {
      stdio: ["ignore", "ignore", "inherit"],
    });
  } catch {
    process.exit(1); // changeset has already said why on stderr.
  }
  return JSON.parse(readFileSync(file, "utf8"));
}

/** How a paragraph says that it asks something of whoever upgrades. */
const MARK = "Breaking: ";

/**
 * What a note says, each paragraph under its heading.
 *
 * ADR 0008 §2 lets a minor break before 1.0, and most of them only add. So the
 * bump says what a release may do, and the author's mark what it does: read off
 * the bump alone, a new button and a removed method were the same news.
 */
function filed(summary, type) {
  const usual = { patch: "Fixed", minor: "Added", major: "Breaking" }[type];
  const under = new Map();
  for (const paragraph of summary.trim().split(/\n\s*\n/)) {
    const text = paragraph.trim().replace(/\s*\n\s*/g, " ");
    const breaks = text.startsWith(MARK);
    const said = breaks
      ? text.slice(MARK.length).replace(/^[a-z]/, (letter) => letter.toUpperCase())
      : text;
    const section = breaks ? "Breaking" : usual;
    under.set(section, [...(under.get(section) ?? []), said]);
  }
  return under;
}

/** The smallest bump a break may travel in, which no install takes by itself. */
function smallestBreak(version) {
  return version.startsWith("0.") ? "minor" : "major";
}

if (pending().length === 0) {
  console.log("No pending changesets — the changelog is unchanged.");
  process.exit(0);
}

const { changesets, releases } = status();
if (releases.length === 0) {
  // `changeset add --empty` records that a change needs no release. There is a
  // file pending and still nothing to write.
  console.log("Only empty changesets — the changelog is unchanged.");
  process.exit(0);
}

const version = releases[0].newVersion;
const sections = new Map();

for (const changeset of changesets) {
  // The packages the author named, not the six the fixed group expands to.
  const named = changeset.releases.map((r) => r.name.replace("@perchjs/", ""));
  const type = changeset.releases.reduce(
    (worst, r) => (rank(r.type) > rank(worst) ? r.type : worst),
    "patch",
  );
  const scope =
    named.length > 0 && named.length < 5 ? `**${named.join(", ")}** — ` : "";
  const said = filed(changeset.summary, type);

  const least = smallestBreak(version);
  if (said.has("Breaking") && rank(type) < rank(least)) {
    console.error(
      `.changeset/${changeset.id}.md breaks something in a ${type}, which an ` +
        `install already made would take by itself. Make it a ${least}.`,
    );
    process.exit(1);
  }

  for (const [section, paragraphs] of said) {
    const line = `- ${scope}${paragraphs.join(" ")}`;
    sections.set(section, [...(sections.get(section) ?? []), line]);
  }
}

function rank(type) {
  return { patch: 0, minor: 1, major: 2 }[type] ?? 0;
}

const date = new Date().toISOString().slice(0, 10);
const body = ["Breaking", "Added", "Fixed"]
  .filter((s) => sections.has(s))
  .map((s) => `### ${s}\n\n${sections.get(s).join("\n")}`)
  .join("\n\n");

const entry = `## ${version} — ${date}\n\n${body}\n`;

// Split on the first release heading rather than on the header's length, so a
// hand-edited preamble does not silently get sliced off.
const existing = existsSync(CHANGELOG) ? readFileSync(CHANGELOG, "utf8") : "";
const start = existing.indexOf("\n## ");
const previous = start === -1 ? "" : existing.slice(start + 1);

writeFileSync(
  CHANGELOG,
  `${HEADER}\n${entry}${previous === "" ? "" : `\n${previous}`}`,
);
console.log(`CHANGELOG.md: added ${version} (${changesets.length} changeset(s)).`);

/**
 * A changelog per package, saying where the real one is.
 *
 * `changesets/action` reads `packages/<name>/CHANGELOG.md` for every package in
 * the release, to compose the body of its version pull request. It reads them
 * all at once and does not tolerate one missing — v1 and v2 alike, which is how
 * two runs died on `ENOENT` before this existed. ADR 0008 §4 wants one changelog
 * at the root, and it still gets one: these carry a heading, the version, and a
 * pointer. Nobody edits them, nothing is described twice, and the action finds
 * the shape it insists on.
 */
const directories = new Map(
  readdirSync("packages").map((dir) => [
    JSON.parse(readFileSync(join("packages", dir, "package.json"), "utf8")).name,
    join("packages", dir),
  ]),
);

let pointers = 0;
for (const release of releases) {
  // A private package is in the plan and not under `packages/`; it publishes
  // nothing, so nothing reads a changelog for it.
  const where = directories.get(release.name);
  if (where === undefined) continue;
  pointers += 1;

  const file = join(where, CHANGELOG);
  const note =
    `The \`@perchjs/*\` packages are released together and share one changelog.\n` +
    `What changed is in the [root CHANGELOG](../../CHANGELOG.md).\n`;
  const section = `## ${release.newVersion}\n\n${note}`;

  const before = existsSync(file) ? readFileSync(file, "utf8") : "";
  const at = before.indexOf("\n## ");
  const kept = at === -1 ? "" : before.slice(at + 1);

  writeFileSync(
    file,
    `# ${release.name}\n\n${section}${kept === "" ? "" : `\n${kept}`}`,
  );
}
console.log(`  and a pointer in each of the ${pointers} published packages.`);
