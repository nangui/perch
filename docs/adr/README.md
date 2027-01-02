# Architecture Decision Records

Perch's structural decisions, with their context, the options set aside and **the rule that would reopen the debate**.

## Why this folder exists

An unwritten decision is a decision that will be relitigated. Each of the records below was argued several times before being settled — without a trace, they would still be.

An ADR is not a living document. **It is never edited**, only replaced by a later ADR that supersedes it. That is what lets you read back why a decision was made, and not only what was decided.

## Index

| # | Decision | Status |
|---|---|---|
| [0001](0001-nestjs-ecosystem.md) | NestJS rather than Go or Rust | accepted |
| [0002](0002-prisma-orm.md) | Prisma rather than Drizzle | accepted |
| [0003](0003-state-protocol.md) | Server-authoritative state, JSON transport + React | accepted |
| [0004](0004-naming.md) | Perch — and the naming principle | accepted |
| [0005](0005-npm-scope.md) | npm scope `@perchjs` rather than `@perch` | accepted |
| [0006](0006-target-market-reading.md) | Reading "target market" in the name's reopening rule | accepted |
| [0007](0007-panel-asset-delivery.md) | `@perchjs/nest` depends on `@perchjs/ui` to serve its assets | accepted |
| [0008](0008-versioning-policy.md) | Lockstep versioning across the five packages | accepted |
| [0009](0009-panel-bundle.md) | The panel is served as a second, self-contained bundle | accepted |
| [0010](0010-state-response-shape.md) | `/state` answers with the whole tree, not a schema patch | accepted |
| [0011](0011-admission-in-waves.md) | Client state is admitted in waves, not in one pass | accepted |
| [0012](0012-ir-at-build-time.md) | The IR is produced at build time, by a Prisma generator | accepted |
| [0013](0013-what-read-only-names.md) | `isReadOnly` names the database owning a value, not a relation | accepted |
| [0014](0014-soft-delete-in-v01.md) | `hasSoftDelete` describes the schema; deletion stays hard until v0.2 | superseded by [0020](0020-what-a-soft-delete-does.md) |
| [0015](0015-cli-command-names-and-layout.md) | The command is `perch panel`, and the CLI writes under `src/admin/` | accepted |
| [0016](0016-file-storage-port.md) | Uploads go up on selection, through a storage port, and the row is written last | accepted |
| [0017](0017-what-an-action-receives.md) | An action's callback takes one record; a bulk trigger runs it per record in one transaction | accepted |
| [0018](0018-how-a-repeater-addresses-its-rows.md) | A repeater's rows are flat paths under a stable key, and its own path holds their order | accepted |
| [0019](0019-what-an-infolist-resolves-against.md) | An entry reads the record by a path and never enters the state map, so an infolist admits nothing | accepted |
| [0020](0020-what-a-soft-delete-does.md) | `delete` marks and `forceDelete` destroys; reads exclude marked rows at every depth, and nothing cascades | accepted |
| [0021](0021-what-scopes-a-relation-manager.md) | A manager is scoped by a column derived from the IR and reached through its parent's address, never from a body | accepted |
| [0022](0022-what-a-layout-says-about-what-it-holds.md) | A layout's `visible` and `disabled` apply to everything under it, folded in one pass after resolution | accepted |
| [0023](0023-what-the-panel-is-allowed-to-serve.md) | The asset manifest names every chunk the bundle is made of, and stays the allowlist it was | accepted |
| [0024](0024-what-a-base-class-may-grow.md) | `Component` may grow, and each new method on it is a breaking change for plugins | accepted |
| [0025](0025-what-a-header-may-offer.md) | A header action must be a `CreateAction`; anything else stops the boot until recordless actions exist | accepted |
| [0026](0026-how-a-filter-is-named.md) | A filter is made from the class it is, and named at construction; PRD 07 is corrected to match | accepted |
| [0027](0027-what-an-icon-is.md) | An icon is a name the panel draws, refused at boot if unknown; a plugin's own mark is not one | accepted |
| [0028](0028-where-a-drawing-lives.md) | A named mark is uniform and a fitted one is drawn to its slot; the same path data is never written twice | accepted |
| [0029](0029-what-a-decision-may-name.md) | A decision names what a file holds; the guard names where it is — correcting ADR 0028's address | accepted |
| [0030](0030-how-a-closed-vocabulary-arrives.md) | A word leaving a closed vocabulary is refused at once, with no deprecation window | accepted |
| [0031](0031-what-validates-a-value.md) | The engine is the one that exists, and a schema from another library is taken where a rule is | accepted |
| [0032](0032-what-an-aggregate-asks-for.md) | One aggregate call carries several named functions over the rows a narrowing keeps; the path is the declaration's | accepted |
| [0033](0033-what-a-group-is.md) | A group answers a key and a size, asked only about the keys the page holds; a date is refused for want of a bucket | accepted |
| [0034](0034-the-budget-moved-after-all.md) | A page's cost is a shape and not a number, correcting ADR 0033's deferral | accepted |
| [0035](0035-what-a-row-may-hold.md) | A row leaves the adapter with no bigint in it, named from the IR rather than sniffed | accepted |
| [0036](0036-when-a-widget-gets-its-numbers.md) | A widget's numbers arrive on their own request after the shell, so a slow one is slow alone | accepted |
| [0037](0037-who-draws-a-date-grid.md) | Ark UI draws the date grid, on a chunk of its own, because the hand-written one was reachable and not navigable | accepted |
| [0038](0038-who-writes-the-stylesheet.md) | Panda CSS writes the stylesheet from `panda.config.ts`; recipes keep the class names and `globalCss` keeps the published properties | superseded by [0047](0047-tailwind-writes-the-stylesheet.md) |
| [0039](0039-what-moving-a-surface-costs.md) | Moving a surface into a layer costs more than its rules: the floors under it, the specificity arguments about it, and the guards that read the other half | retired by [0041](0041-what-the-stylesheet-migration-cost.md) |
| [0040](0040-what-a-stylesheet-guard-promises.md) | The suite promises floors every surface must answer, not that any surface looks right; a new surface test needs an expensive decision, not a gap in a count | accepted |
| [0041](0041-what-the-stylesheet-migration-cost.md) | What twenty-seven moves found, and why ADR 0039's procedure is retired rather than replaced | accepted |
| [0042](0042-the-pointer-target-floor-has-two-forms.md) | The pointer-target floor is 2.5.8 and both its forms, the spacing one being what the radio's dot meets | accepted |
| [0043](0043-what-a-notification-carries.md) | A notification carries a title, a body and a tone; how long it is shown is the renderer's; PRD 08 is corrected to match | accepted |
| [0044](0044-what-a-password-field-holds.md) | A password field holds what was typed and never what is stored; on an edit, blank means unchanged | accepted |
| [0045](0045-which-rows-a-save-may-delete.md) | A save deletes only the rows its form was opened on, and refuses one that somebody else deleted; its decision 6 is replaced by [0046](0046-what-a-save-does-with-a-value-that-moved.md) | accepted |
| [0046](0046-what-a-save-does-with-a-value-that-moved.md) | A save is refused once where a value moved while its form was open, and saving again goes through | accepted |
| [0047](0047-tailwind-writes-the-stylesheet.md) | Tailwind v4 writes the stylesheet, applied under the panel's own classes as Filament does; no published name moves | accepted |
| [0048](0048-who-draws-a-chart.md) | The panel draws its own charts over `d3-shape` and `d3-scale`, in a chunk of its own, with its classes and its tokens | accepted |
| [0049](0049-what-a-search-across-the-panel-reads.md) | ⌘K searches the columns the lists already search, five rows a resource and no count, in one request, and only what its reader may list | accepted |
| [0050](0050-what-an-export-writes.md) | An export is one read of what the list shows, ten thousand rows at most, refused past that and never cut; values and not their presentation, as CSV | accepted |
| [0051](0051-what-a-filter-by-a-relation-asks.md) | A filter by a relation reads its choices when it is opened, fifty at most; a link naming a row that is gone still narrows, and the declaration decides who sees the names | accepted |
| [0052](0052-whose-hooks-write-a-row-in-a-tab.md) | A row added or edited in a tab goes through the hooks of the resource for its model; the tab keeps its own policy, and names one where two would write | accepted |
| [0053](0053-which-hooks-a-copy-calls.md) | A copy is written by the resource's service and announced, and not shaped as something typed; an option made in a select calls every hook of a create | accepted |

## Format

```
Context           the problem, in a few lines
Options           what was compared, against which criteria
Decision          what is kept
Consequences      what it locks in, what it costs
Reopening rule    what — and only what — would reopen the debate
```

The last heading is the most important one. Without it an ADR protects nothing: a returning urge is enough for everything to start over.
