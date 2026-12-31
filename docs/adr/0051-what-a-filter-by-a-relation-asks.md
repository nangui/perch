# ADR 0051 — What a filter by a relation asks

**Status:** accepted · **Scope:** Perch (`@perchjs/core`, `@perchjs/nest`, `@perchjs/ui`)

## Context

PRD 07 §3 and §5 ask for `SelectFilter.make('authorId').relationship('author', 'name').searchable()`: the orders of one customer, the posts of one author. How it is written is settled. `SelectFilter` takes a fixed list today and nothing else.

A fixed list is in the declaration and costs nothing. The rows of another table have to be read, on the page a panel shows most, and named to whoever may see that page. A link may also name one that has since gone. Those three are what has to be settled.

## What verification established

Read in this repository on 31 December 2026, and measured on PostgreSQL 17.

1. **It can be had today, by hand.** A `SchemaFilter` holding a `Select.relationship()` draws the choice, with its clause written by the author. Through `PrismaDataAdapter`, over 20,000 authors and as many countries, that list costs five reads where the same list without it costs three, and seven once a row is chosen. Half of what it adds is counting a table whose count nobody reads.

2. **What it costs is paid at every page turned**, whether or not anybody opens the filters. On a table of a million names, in SQL:

   | Read | Time |
   |---|---|
   | the first fifty by name, no index on it | 21 ms |
   | the same, with an index | 0.4 ms |
   | counting the table | 15 ms |
   | one row by its key | 0.8 ms |
   | the first fifty that contain a term | 71 ms |

3. **The filtered read needs an index of its own.** Of two million rows, those of one parent take 28 ms without an index on the foreign key and 0.4 ms with one. PostgreSQL does not make that index by itself, and neither does Prisma.

4. **A link that names a row which is not there takes the list down.** In the filter of verification 1, a key nobody has, the key of a deleted row, `abc` and `99999999999` all answer 500. The choice is looked up to turn its text into what the column holds; where it is not found the text is compared as it is, and Prisma refuses text against an `Int`. Deleting a customer is enough to break every link somebody kept to their orders.

5. **A form's `Select.relationship()` asks no policy of the table it reads.** The declaration decides, as it does for a column that reads `author.name`. The search over the whole panel does ask, because nobody declares what it reaches.

6. **A deleted row is left out of every read**, that of the choices included.

## Options

For when the choices are read:

| | What it gives | Kept or not |
|---|---|---|
| **A. With every page of the list** | Nothing to wait for on opening the filters. | Not kept. Verification 2: a read on every page turned, for a panel that is closed on most of them. |
| **B. When the filters are opened** | A list costs what it did. The first opening waits for one read. | **Kept.** A search needs the route anyway. |

For a link that names a row which is not among the choices:

| | What it gives | Kept or not |
|---|---|---|
| **C. Ignore it, as for a value a fixed list does not have** | One rule for every choice. | Not kept. Whoever kept a link to one customer's orders is shown everybody's, and an export taken there holds everybody's. |
| **D. Apply it, and show the key where there is no name** | The rows the link asked for, and a chip that says the list is narrowed. | **Kept.** |

## Decision

**1. The filter is named after the foreign key**, or points at it with `.path()`, and names a relation to one row. Anything else stops the boot: a relation to many, a relation held by more than one column, a label the other model does not have, a filter given both a relation and a fixed list.

**2. The choices are read when the filters are opened**, by `GET {panel}/api/:resource/filters/:name/options`, and by the same address under a relation manager. Fifty at most, ordered by their label, without counting the table. Who may ask is who may read the list, and every refusal is a 404.

**3. `.searchable()` lets a reader type, and the server searches the label and nothing else.** Without it the fifty are all there is, and a table with more should have it. The guide says so beside the method.

**4. A key a link carries is turned into what the column holds from the schema, and not from the choices.** One the column could not hold, such as `abc` or a number past what an `Int` keeps, is a value no row has: it narrows nothing and is not echoed. One it could hold is applied, whether or not a row answers to it. The clause is built without a read, so an export asks nothing more than before.

**5. The name of the row chosen is read by its key**, beside the page and not before it, one read for each such filter in use. Where no row answers, the chip and the control show the key.

**6. The declaration decides who sees the names**, as for a form's select and for a column through a relation. No policy of the other resource is asked. A filter lists every row of the other table and not only those the list reaches, so the guide says it in those words.

**7. A form's select and a `SchemaFilter` read their key by the rule of 4.** Verification 4 is a fault in what is published, and it is corrected before anything is built on it.

**8. Deliberately not here**, each named so a reader learns it was decided rather than forgotten: choosing several rows, a choice for the rows that have no parent, narrowing the choices by a condition, and a relation to many.

## Consequences

- **PRD 07 §9 counts one read more**: the name of the row chosen, for each filter by a relation in use. A list with none in use costs what it did.
- **The first opening of the filters waits.** The control has to say that it is loading, and say so when the read fails.
- **An index on the foreign key is the application's to add.** The guide gives verification 3.
- **A key that is text is passed as it came.** The representation does not say when PostgreSQL keeps a `String` as a `uuid`, so a malformed one still reaches the database. That is so of a record's own address today, and correcting it is a change to the generator.

## Reopening rule

**One:** an application has to hide some rows of the other table from a reader who may see this list. Then decision 6 is not enough, and the answer is a scope the filter declares, not a policy asked row by row.

**Two:** choosing several is asked for. Decision 4 holds for each key, and what is left is how a link carries a list.

**Three:** the representation learns the database's own types. Then the last consequence goes.

Does not reopen this: that a fixed list ignores a value it does not have. It is the whole of its own set, and a table is not.
