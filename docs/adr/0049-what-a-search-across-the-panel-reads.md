# ADR 0049 — What a search across the panel reads

**Status:** accepted · **Scope:** Perch (`@perchjs/core`, `@perchjs/nest`, `@perchjs/prisma`, `@perchjs/ui`)

## Context

PRD 05 §8 asks for a search across every resource, opened with ⌘K. A list already has a search of its own, so a reader who knows which list a record is in can find it. One who does not opens them one after another.

The box is the easy half. This route reads from every table at once, on almost every keystroke, for whoever is signed in. What it may read, and how often, is what has to be settled first.

## What verification established

Read in this repository on 31 December 2026, and measured on PostgreSQL 17 with a table of 200,000 rows and two text columns, on a machine with eight cores.

1. **What a search may reach is already declared.** `.searchable()` lets a term reach a column and lets the server accept it. Its comment says why nothing else is searched: the rows that come back narrow down a value nobody displayed. Columns a reader may not see are dropped before the term is applied.

2. **Some resources cannot be listed at all.** One that declares `can.view` decides row by row, and a list has no row in hand. `mayList` answers 404 for it, because filtering afterwards gives short pages and a total that lies.

3. **A term nobody typed anywhere costs the most.** Six rows for a common term take 0.2 ms, since the read stops at the sixth. For a term found nowhere every row is compared: 101 ms. With a trigram index the same question takes under 1 ms.

4. **Counting costs more than finding.** `findMany` always asks for a total beside its rows. For the common term of the line above, the rows take 0.2 ms and the count 26 ms.

5. **Ten tables at once are bearable, and take ten connections.** Ten absent terms take 520 ms two at a time, 220 ms five at a time and 170 ms ten at a time. A `pg` pool holds ten connections unless told otherwise, and it is the application's own: the panel has no other.

6. **A record does not always have a name.** The IR infers a label from `name`, `title`, `label`, `email`, `slug` or a unique text, and falls back to the key. A sighting in the demo is called `147`, and what a reader would know it by is its species and its site.

7. **Filament's own answer**, from its version 5 documentation: a resource is searched as soon as it has a title attribute; up to 50 results each; the term is split into words unless told not to; relations shown in a result are loaded lazily unless the author rewrites the query; a record its reader may neither view nor edit is left out.

8. **`cmdk`, which shadcn/ui draws its palette with, is 24.5 kB gzipped** with the dialog it brings. The panel already opens a native `<dialog>`, which traps the focus and closes on Escape by itself.

## Options

What is searched:

| | What it gives | Kept or not |
|---|---|---|
| **A. The columns a list already searches** | Nothing to declare, and no column reachable that was not. | **Kept.** |
| **B. Only resources that ask for it** | No table is read that nobody thought about. | Not kept. The declaration it would wait for has been made, column by column, and ⌘K would open on nothing until somebody read the guide. |
| **C. Every text column** | The most results. | Not kept. Verification 1: it is a way to read a password hash one letter at a time. |

How it is asked:

| | What it gives | Kept or not |
|---|---|---|
| **D. One request for each resource** | The slow one is slow alone, as for a widget. | Not kept. Groups would arrive one by one and push the others down, under a reader about to press Enter. A dashboard is looked at, and this is aimed at. It is also ten requests a keystroke. |
| **E. One request for all of them** | One answer, drawn once. | **Kept.** |
| **F. A search index** (a table of its own, or an engine) | Speed at any size, and ranking. | Not kept. It has to be kept in step with writes the panel does not make, and it is a second copy of rows that a tenant's scope has to reach. |

## Decision

**1. A resource is searched by the columns its table declares searchable**, those this reader is shown and no other. `globalSearch = false` on the resource takes it out. A resource with no searchable column is not searched.

**2. Whoever may not list a resource finds nothing in it.** `viewAny` refuses, and so does `mayList`: a resource that decides row by row is left out until scoping exists in the adapter, for the reason its list is. Deleted rows are out, as they are from a list, and there is no way to ask for them here. The answer never says that a resource was left out for this.

**3. It reads through the `DataAdapter` and nothing else**, so what scopes a list to a tenant will scope this. There is no raw statement and no second path to the rows.

**4. Five rows for each resource, and no count.** Six are read, and a sixth means the group ends with a link to that resource's list, narrowed to the term. The port learns to read without counting, for verification 4. An adapter that ignores it is slower and not wrong.

**5. Resources are asked five at a time**, which leaves the application half of a default pool. **The browser has one request in the air**: what is typed meanwhile waits, and only the last of it is sent. A slow database is then asked less often rather than more.

**6. The term is not split into words**, which PRD 05 §8 settled. It is cut at the length a list's is, and sent after a pause in typing.

**7. A result is a title, some details and an address.** The title is the label field, or the resource's own label and the key where there is no better name. The details are the searchable columns, so somebody who typed an address sees the address, and somebody looking for an owl sees which sighting it was. `globalSearch` may name both instead, **as paths and not as the functions PRD 05 §8 sketches**: a path says which relation to load with the rows, and a function that reads `author.name` cannot, which is the lazy loading of verification 7. Paths are checked at boot like a column's.

**8. The address is one its reader may open.** The View page where there is one, the Edit page where `update` allows it for that row, and otherwise the list narrowed to the term. A result that leads to a 404 is a promise the panel broke.

**9. The menu is searched too**, by the server and in the same answer: resources and pages this reader has, by name, before any record. With nothing typed the box shows the menu, which the page already holds.

**10. One resource's failure is its own.** The others answer, the log says what happened, and the group says that it could not be searched. An empty answer there would say the record does not exist.

**11. The panel draws the palette**, on the `<dialog>` it has, with the combobox pattern: the focus stays in the box, the arrows move through the results and Enter follows the one that is marked. A button in the top bar opens it, as do ⌘K and Ctrl+K, unless something on the page has already answered to those keys. No dependency is added.

**12. Deliberately not here**, each named so a reader learns it was decided rather than forgotten: actions on a result, ranking, tolerance to misspelling, recent searches, and changing the theme from the box.

## Consequences

- **An upgrade turns this on.** It reads nothing a reader could not already search for, and it does read more tables, more often. The upgrade guide has to say so, with the line that turns one off.
- **Large tables want a trigram index**, and the guide has to give the statement. Without one, a table of a few million rows takes seconds to say it holds nothing, and holds the answer of the others with it.
- **A resource with a `can.view` is missing from the results**, and its author will wonder why. The guide says it beside the first example, since the panel may not say it to a reader.
- **`contains` is all that matches.** Accents count, and so does the order of the words.
- **The top bar gains its third part**, and the panel follows shadcn-admin there in what it does and how it looks, without taking its component.

## Reopening rule

**One:** scoping by row arrives in the adapter. Then decision 2 leaves out resources it no longer has to.

**Two:** a panel with trigram indexes in place is measured above 400 ms at the 95th percentile, from a term sent to its answer. Then the cost is the number of tables, and options D and F are worth pricing again.

**Three:** a second screen needs a list that filters as somebody types with the focus held in a box. Then the pattern of decision 11 is being written twice, and a library that holds it is the cheaper one.

Does not reopen this: that Filament splits the term into words, or that another panel ranks its results. Both are wanted by somebody, and neither changes what may be read.
