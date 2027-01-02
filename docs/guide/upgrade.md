---
title: Upgrade
---

# Upgrade

Every `@perchjs/*` package carries the same version number and they are released together,
so an upgrade is one command rather than seven decisions.

```bash
pnpm up "@perchjs/*@latest"
```

**Before 1.0, the minor is the breaking one.** npm reads `^0.2.0` as `>=0.2.0 <0.3.0`, so a
release that asks something of you cannot arrive under an install you already ran. That is
why the tiers land on minors, and it is the reason this page is short: the breaking changes
are collected at the boundary rather than dripped through patches.

This page starts at `0.2`. Going from `0.1` to `0.2` added things and took nothing away,
so there was nothing to do, and a section saying so would be a section about nothing.

## 0.8 to 0.9

### The hooks of a resource run for the rows of a tab

A row added or edited in a [relation manager](./relation-managers) was written straight to the
database. It now goes through the hooks of the resource for its own model, as a row of its
list does: `mutateFormData…`, `handleRecordCreation`, `handleRecordUpdate`, and the
`before…` and `after…` pairs.

- **Nothing to do** where that resource has no hooks, or where no resource has that model.
- **A hook that reads a field** now also receives the form of the tab, which may not hold it.
  Ask `if ("minutes" in data)` before using `data["minutes"]`.
- **A hook that hashes a password** now runs there too. A tab whose form has a password field
  stored it as it was typed until now: those passwords need a reset.
- **Two resources for one model** that both shape or write its rows stop the boot, where a tab
  with a form or a `ReplicateAction` holds such rows. Add `.writtenBy(OrdersResource)` to the tab.

### So do they for a copy, and for an option made in a select

Both were written straight to the database as well.

- **`ReplicateAction`** calls `handleRecordCreation`, `beforeCreate` and `afterCreate`. What
  arrives is the whole row and not a form. `mutateFormDataBeforeCreate` is not called: change a
  copy in `.beforeReplicaSaved()`.
- **`.createOptionForm()`** calls every hook of a create, of the resource the option belongs to.
  Its dialog may hold fewer fields than the form of that resource.
- **Code that made up for it**, in `.beforeReplicaSaved()` for instance, would now do the work
  twice. Take it out.

## 0.6 to 0.7

### A time zone that does not exist stops the boot

`TextColumn.make("seenAt").dateTime({ timezone: "Europe/Pariss" })` used to start, and the
page failed in the browser of whoever opened the list. The boot now names the column. Write
the zone as the IANA list does, `Europe/Paris` or `UTC`.

## 0.5 to 0.6

Five things, about passwords, the rows of a repeater, two people on one record, unique
fields and a search over the whole panel. The compiler sees none of them.

### A password field no longer opens on the stored value

`TextInput.make("password").password()` used to carry what the row holds into the page. On
an edit the box now opens empty, and leaving it empty keeps the stored value: it is not
required, no rule runs on it, and nothing is written. A create is unchanged.

- **A hook that hashes** needs `if ("password" in data)` around it, because the path is
  absent when nobody typed. Hashing `String(data["password"])` without asking stores the
  hash of the word `undefined`.
- **A field that showed a stored secret** behind the reveal button, an API key for
  instance, opens empty. Leave `.password()` off to go on showing it.
- **A writable column over a password field** stops the boot, since a cell shows what the
  row holds. Take it out of the table.
- **A page with a `submit` of its own**, under a record or not, opens empty too, and blank
  means "unchanged" only on a record's own form. Your handler receives no password, or an
  empty one, when nobody typed: keep the stored one yourself, on a page of mail settings
  for instance. With `.required()` the page asks for one every time.

**Accounts edited before this may be locked out.** Where the save hook hashed whatever
arrived, saving any other field hashed the stored hash again. Nothing can undo that: those
accounts need their password reset.

### A save deletes only the rows its form was opened on

A repeater's save deleted every row the list did not name, including one somebody else had
added while the form was open. The page now says which rows it opened on, in `opened`
beside `state`, and gives them back with the save. A row goes only if it is in there and
the list no longer names it. The panel does this by itself.

- **A script that calls the save route** has to send `opened` to delete a row, as in
  `{ "state": { "lines": ["1"] }, "opened": { "rows": { "lines": ["1", "2"] } } }`. Without
  it, rows are added and edited and none is removed.
- **A host that draws `PanelRelations` itself** gets the same value as the fourth argument
  of `saveChild`, and has to put it in the body.
- **A save is refused where a row it names was deleted by somebody else.** It used to come
  back as a new row. The message is on the repeater, and removing the row lets the save
  through.

### A save says when a value changed while its form was open

Two people open a record, the first saves, and the second used to put every old value back
without either being told. The page now carries a short digest of each value it was given,
in `opened.marks`. Where the record no longer matches one, the save is refused once: a field
the reader left alone shows the new value, one they typed in keeps what they typed, and each
says so. Saving again goes through. The panel does this by itself.

- **A script that calls the save route** and sends no `marks` is written as before.
- **A host that draws `PanelRelations` itself** returns the whole answer of the save from
  `saveChild`, `moved` included.
- **`mutateFormDataBeforeFill` runs on a save too**, to know what the form would show. A
  field it changes the value of is not compared, so nothing is said when that one moves.
- **Two saves at the same instant** can still overwrite each other, and a cell written from
  the table still replaces what is there.

### A field nobody sent shows what the record holds

On an edit, a field that appeared while somebody was typing used to come up blank, and a
disabled one went blank at the first round trip. Both show the stored value now, and neither
refuses the save for being required. Nothing more is written than before.

- **`mutateFormDataBeforeFill` runs on a round trip too**, where a visible field was not
  sent or is locked.
- **A script that saves an edit without a required field** is no longer refused when the
  record already holds a value for it.
- **A client of your own** adds the `opened` of a round trip to the one it has, or a field
  that appeared is saved without being compared.

### `.unique()` is checked

It was declared and never asked. A value another row holds is now refused when the form is
saved, with a message on the field, where the write used to fail on the column's constraint.

- **A `.unique()` over a column with no constraint** starts refusing values it let through.
  Take it off if two rows may share one.
- **A `.unique()` in the form of an action or of a page** stops the boot, since the panel
  does not write those and nothing would ask. Check it with `.rule()`, or where the values
  are used.

### The panel searches every resource at once

A button in the bar and <kbd>⌘K</kbd> or <kbd>Ctrl</kbd> <kbd>K</kbd> open it. It reaches the
columns your lists already search, for whoever may list them, so nobody can find anything
new with it. It does read more tables, more often.

- **A large table** wants [an index](./resources.md#a-large-table-wants-an-index) on what it
  searches, or `globalSearch = false` on its resource to be left out.
- **A `.searchable()` column that is not text**, a number, a date, an enum or a list, stops
  the boot. Its list failed as soon as somebody searched it. Take `.searchable()` off.
- **An adapter of your own** may skip the count where a query says `count: false`. One that
  counts all the same is slower and not wrong.

## 0.4 to 0.5

Four things, and the compiler sees one of them. An export changed name, a field or
column you never gave a label to is now headed differently, three controls above,
beside and below a table are drawn by other elements, and what an action answers with
is a toast.

### `Calendar` is now `CalendarSurface`

The month grid the date field draws was hand-written, and it was reachable from the
keyboard without being navigable: thirty-one tab stops under a `role="group"`, with no
arrow keys. It is now a real date grid: one tab stop for the month, the arrows across it,
Home and End to the month's own ends, Page Up and Page Down between months. It also lives on
a chunk fetched when a reader opens a calendar, so a form with a date on it pays for the
grid when one is opened rather than on every page.

```diff
-import { Calendar } from "@perchjs/ui";
+import { CalendarSurface } from "@perchjs/ui";
```

The props are the same four, plus one: `timeZone`, which is the zone the field declared.
Pass it and the grid marks the panel's today; leave it out and it marks the browser's. A
string that is not a zone is ignored rather than obeyed, so a typo in a column's `timezone`
stays a word spelled wrong instead of a calendar that will not draw.

`DateTimePicker` itself did not change. Its props, its ISO value contract and the shape it
reports are what they were. The grid behind it is what moved.

### Two things the grid now does differently

Both of them towards what the panel was already drawing, so neither needs anything from you:

- **A day lent by a neighbouring month is no longer selectable.** It is still shown, so the
  grid keeps its height between months, and it has been greyed with `cursor: not-allowed`
  all along. Now the cursor is telling the truth.
- **A date field with no value opens on today.** It opened on January 2026 before, every
  time, from a fallback written as a placeholder and never revisited.

### A field with no label of its own reads its path as a heading

A field, column or entry has always fallen back to its path when nothing named it, and
it printed that path exactly as written. A table headed `Species | Site | count |
certainty` and a form asked for `name`, `region`, `habitat`. The lower-case ones were
the paths, printed exactly as the resource wrote them.

They are read as headings now, the way a page's title already was:

```diff
-count            certainty            confirmed
+Count            Certainty            Confirmed
```

`commonName` reads as `Common name`, and `common_name` and `import-orders` the same. A
dotted path keeps its segments, so `site.name` is `Site name` rather than `Name` and a
table holding it beside `observer.name` does not head two columns alike.

Nothing to do, unless you had been relying on the old text. A label you gave is
untouched, including an empty one: ``.label("")`` still means no label rather than no
name, and only an absent label falls back.

### A theme that styled the row menu, the column menu or the page size

The row menu is no longer a `details.perch-row-actions`. Its button is
`.perch-row-actions__open`, carrying `data-state="open"` while the menu is open. Its menu,
`.perch-row-actions__menu`, is drawn at the end of the page and only while it is open, and
an item in it is a `.perch-table__action` with `role="menuitem"`, carrying
`data-highlighted` while the pointer or the arrow keys are on it. The page size is no
longer a native `select` either: it is the same control a filter uses, a `.perch-control`
inside `.perch-list__size`.

The column chooser is no longer a `details.perch-columns`. Its button is still
`.perch-columns__button`, now a `<button>` carrying `data-state="open"` while its menu is
open. The menu, `.perch-columns__menu`, is drawn at the end of the page and only while it
is open, and a column in it is a `.perch-columns__item` with `role="menuitemcheckbox"` and
`aria-checked`, rather than a `label.perch-columns__row` round a checkbox.

A rule on `.perch-row-actions[open]`, `.perch-columns[open]`, `.perch-columns__panel` or
`.perch-list__size select` now reaches nothing.
Nothing to do otherwise: a theme that only set the panel's tokens sees the new controls
in its own colours.

### A theme that styled the notice above a list

What an action answers with is a toast now, not a `p.perch-notice` before the table: a
`.perch-toast` with a tone class (`--success`, `--warning`, `--danger` or `--info`) inside
`.perch-toasts`, holding `.perch-toast__title`, `.perch-toast__body` and
`.perch-toast__close`. `.perch-notice--success`, `--warning` and `--info` are gone;
`.perch-notice` stays, for the failure a form shows when the server cannot be reached. A
theme that only set the panel's tokens sees the toast in its own colours.

## 0.3 to 0.4

Three things, all on the `DataAdapter` port, and the compiler sees all three. If you
have never written an adapter of your own there is nothing in this section for you.

### An adapter of your own has to be able to aggregate

`DataAdapter` gained a method. `aggregate` takes the same narrowing a `findMany` takes, plus
a set of functions keyed by whatever you are drawing, and answers one value per key:

```ts
import type { Aggregation, AggregateQuery, AggregateResult } from "@perchjs/core";
import type { ModelMeta, Row } from "@perchjs/core";
import { auditAggregations } from "@perchjs/core";

declare const meta: (model: string) => ModelMeta;
/** The rows a page would have listed for this narrowing, and no others. */
declare const narrowed: (query: AggregateQuery) => readonly Row[];
/** Your arithmetic. The rules around it are what this release asks of you. */
declare const worked: (fn: Aggregation["fn"], values: readonly unknown[]) => number;

async function aggregate(query: AggregateQuery): Promise<AggregateResult> {
  // What a column admits is read from the schema rather than left to the
  // database. Some databases will happily sum a boolean, and an adapter that
  // lets them makes the same panel answer differently underneath.
  const complaints = auditAggregations(meta(query.model), query.aggregations);
  if (complaints.length > 0) throw new Error(complaints.map((one) => one.problem).join("; "));

  const rows = narrowed(query);
  const answer: Record<string, number | null> = {};

  for (const [key, one] of Object.entries(query.aggregations)) {
    const path = one.path;
    if (path === undefined) {
      answer[key] = rows.length;
      continue;
    }
    const held = rows
      .map((row) => row[path])
      .filter((value) => value !== null && value !== undefined);

    // Null, not zero, where there was nothing to work over. A zero is a total
    // a reader can see and nobody worked out. A count is the one exception.
    answer[key] = one.fn === "count" ? held.length : held.length === 0 ? null : worked(one.fn, held);
  }
  return answer;
}
```

Required rather than optional, so your adapter stops compiling rather than failing the first
time a page asks it for a total. That is the trade this release makes on purpose.

Two notes that ask nothing of you. The half of a `Query` that decides which rows is now
called `Narrowing`, and `Query` extends it, so anything you wrote that builds or takes a
`Query` is unchanged. And `aggregate` is handed to the callback of `transaction` along with
everything else, because that callback is handed a `DataAdapter`.

If you use the adapter `@perchjs/prisma` ships, you have nothing to do. It implements the
method, in up to two statements per call: a count of rows goes through the route a page
total already used, and everything naming a column goes in one object.

### And it has to be able to group

`DataAdapter` gained a second method, for the same reason and in the same shape.
`groupBy` takes a narrowing and one column, and answers a key and a size per group:

```ts
import type { GroupCount, GroupQuery, GroupKey, ModelMeta, Row } from "@perchjs/core";
import { auditGroupKey } from "@perchjs/core";

declare const meta: (model: string) => ModelMeta;
/** The rows a page would have listed for this narrowing, and no others. */
declare const narrowed: (query: GroupQuery) => readonly Row[];

async function groupBy(query: GroupQuery): Promise<readonly GroupCount[]> {
  const complaints = auditGroupKey(meta(query.model), query.by);
  if (complaints.length > 0) throw new Error(complaints.map((one) => one.problem).join("; "));

  const totals = new Map<string, GroupCount>();
  for (const row of narrowed(query)) {
    const held = row[query.by];
    const key = (held === undefined ? null : held) as GroupKey;
    // Filed by type as well as by value, so a row holding the word "null" and
    // a row holding nothing are two groups rather than one.
    const under = `${typeof key}:${String(key)}`;
    totals.set(under, { key, total: (totals.get(under)?.total ?? 0) + 1 });
  }
  return [...totals.values()];
}
```

Three things it owes, and each is a thing an implementation gets wrong on its own.

The size is every row of the group the narrowing kept, not the part of it the caller is
about to draw. Nothing is capped: what bounds a grouped read is the clause the caller
sends, which for a page is the keys its own rows hold, so a cap here would be a number
picked rather than derived. And rows holding nothing in that column are a group keyed
`null`, not rows left out, because a caller that drew them with no group to put them in
would be showing rows nothing accounts for.

If you use the adapter `@perchjs/prisma` ships, you have nothing to do.

### The contract for adapters asks more than it did

`checkDataAdapter` from `@perchjs/testing` now asks about aggregates as well, and needs
nothing declared for it. A suite of yours that was green may go red, which is the point of
owning a contract.

What it asks: that a count of rows answers what a page answers as its total, that an empty
set answers null rather than zero, that the arithmetic agrees with the rows themselves, that
a marked row is out of an aggregate while it is out of the page, and that a function the
column cannot bear is refused rather than passed along.

What it still does not ask, so that you know where you are on your own: the arithmetic over
a `Decimal` or a `BigInt`, which is where an adapter that rounds quietly would show.

## 0.2 to 0.3

Five things, and the compiler sees none of them. Two are versions the panel now asks of its
host. One stops the boot, loudly and by name, which is how you will find out. The last
changes what a page draws.

### A request that changes something has to say it came from the panel

No action if you use the panel through its own screens. This is for anybody with a client of
their own.

A page on another site can make a reader's browser post to your panel, and the browser sends
their cookies with it. The panel used to accept such a request: a plain HTML form posting
`application/x-www-form-urlencoded` created a row, and one posting `id=1` to a delete action
deleted it. Express parses a form body into the same nested object JSON would have produced,
so the route could not tell the two apart.

A request that changes something now has to be `application/json`, or carry the header
`x-perch-panel`. Neither is available to a form on another page. If you post JSON, which the
panel's own client does everywhere except when it sends a file, nothing changes. If you post
a file from a client of your own, add the header:

```sh
curl -X POST https://example.com/admin/api/posts/upload \
  -H 'x-perch-panel: 1' -F path=cover -F state='{}' -F file=@cover.png
```

A refused request answers 404, which is what every other refusal here answers, and reading
routes are untouched.

### The panel asks for a platform of its own

`@perchjs/nest` takes `@nestjs/platform-express` at `^11.2.6 || ^12.0.0`, where it used to
take any 11.

The upper half is new support. NestJS 12 works, and needs nothing said or done: it publishes
as ESM only, the panel's CommonJS build loads it through Node's own support for doing that,
and both halves of the range are built and tested in this repository's own CI rather than
assumed.

The floor inside 11 is the half that asks something of you. The platform pins its multipart
parser exactly, and the panel's upload route refuses a field name carrying brackets by
handing that parser a limit. A parser older than the one 11.2.6 pins does not refuse that
option, it ignores it, so the refusal quietly does nothing and nothing anywhere says so. The
range is where it says so.

```sh
pnpm up "@nestjs/platform-express@^11.2.6"
```

npm refuses an install that leaves a peer range unsatisfied. pnpm warns and carries on,
so read its warnings once after this upgrade rather than scrolling past them. And if an
override in your own manifest holds the parser below multer 2.2.0, no range can see it.
`perch doctor` can, and names the version it found.

### Node 22.12

`@perchjs/nest` and `@perchjs/testing` ask for Node 22.12 or later, where they asked for 22.
The other five packages still ask for 22.

It follows from the line above. Loading an ES module from CommonJS is what these two do
on NestJS 12, and Node grew that ability in 22.12. On 22.11 the panel does not load at
all, with `ERR_REQUIRE_ESM`. On 22.12 it loads and prints an experimental warning every
time it does. From Node 24 it is silent, which is the quieter place to be.

The floor sits on the package rather than on the combination, so it is asked of an
application on NestJS 11 too, where the platform is CommonJS and nothing needs it. A
manifest has no way to say "only when your platform is ESM", and the alternative is a
floor that is right for most readers and silently wrong for the ones it matters to.

`engines` is a declaration rather than a gate. pnpm installs past one it does not
satisfy without a word, unless you have set `engine-strict`, and what arrives instead of
a refusal is a panel that does not load. That is why this page says it rather than
leaving it to the manifest.

### A resource that offers `ViewAction` has to say how a record reads

`ViewAction` is a link to the record's View page, and that page is the resource's infolist.
A resource that offered the button without declaring one drew a button that answered 404.
Nothing said so: the list looked right, and the reader found out by pressing it.

The boot now refuses it, naming the resource and the action. The same refusal already
applied to `ViewAction.make().inModal()`, which had nothing to open; the link form was let
through on the grounds that its 404 said the same thing. It says it to the one person who
cannot act on it.

If a resource of yours stops booting with a complaint about an `infolist()`, it is this.
Declare one:

```ts
import { Schema, Table, TextColumn, TextEntry, TextInput, ViewAction } from "@perchjs/core";
import { PanelResource } from "@perchjs/nest";

@PanelResource({ model: "Post" })
export class PostsResource implements PanelResource {
  form() {
    return Schema.make([TextInput.make("title")]);
  }

  infolist() {
    return Schema.make([TextEntry.make("title")]);
  }

  table() {
    return Table.make()
      .columns([TextColumn.make("title")])
      .actions([ViewAction.make()]);
  }
}
```

Or drop the action, if a record of that resource is not meant to be read on its own.
Nothing else offers the page, so nothing else has to change.

A relation manager is unaffected. A link in one was already refused, a child having no page
of its own at all.

### An entry with no name of its own now borrows its path

`TextEntry.make("family")` used to draw its value with nothing beside it, while
`TextInput.make("family")` drew `FAMILY` above the box. The same declaration, read two ways.
An entry now falls back to the path it reads, which is what a field in the same position
already did and what a column already did in its heading.

Most pages get better and need no edit. Two cases are worth a look.

An entry you left unnamed on purpose now has a name. Say so explicitly and it stays as it
was:

```ts
import { TextEntry } from "@perchjs/core";

export const quiet = TextEntry.make("headline").label("");
```

An empty string is a name you chose, not the absence of one, so the fallback leaves it
alone.

An entry that reads through a relation shows the path as written, `customer.email` and not
`Email`. That was already true of a field and of a column heading, and the answer is the
same in all three: give it a label.

`RepeatableEntry` is unaffected. Its label is the heading of a group rather than the name of
a value, and nothing that groups invents a heading out of a path.

### Date ranges in the filter bar

No action. A `DateRangeFilter` now takes two cells of the bar instead of one, and its two
boxes sit at their own width inside them. Sharing a single cell squeezed each box under
what a native date control needs, so the browser clipped it and took the calendar button
off the end.
