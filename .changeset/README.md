# Changesets

Each pending release note is one Markdown file in this folder, written by whoever
made the change. `pnpm changeset` creates one interactively.

Two things here differ from a default Changesets setup, both required by
[ADR 0008](../docs/adr/0008-versioning-policy.md):

- **`fixed` covers `@perchjs/*`.** Every one of them carries the same version
  and is published with the others, including those unchanged in that release.
  So the bump you pick in a changeset applies to all of them, whichever package
  you name.
- **`changelog` is `false`.** Changesets would otherwise write one CHANGELOG per
  package, each describing the same release. `scripts/changelog.mjs`
  folds the pending changesets into the single root `CHANGELOG.md` instead, and
  `pnpm release:version` runs it before the bump.

**Before 1.0, minor is breaking.** npm reads `^0.2.3` as `>=0.2.3 <0.3.0`, so the
v0.1 → v0.2 → v0.3 tiers of PRD 00 §6 land on minors. Pick `patch` for a fix and
`minor` for anything new or breaking; `major` is for 1.0 and after.

**Say what breaks in a paragraph of its own, beginning `Breaking: `.** It is filed under
that heading in the changelog, and the rest of the note under "Added" or "Fixed". What a
reader has to do goes in [the upgrade guide](../docs/guide/upgrade.md), under the version
it lands in. A test refuses the one without the other.

```md
---
"@perchjs/core": minor
---

`ExportAction` hands over the list as a CSV file.

Breaking: a column whose time zone does not exist stops the boot.
```
