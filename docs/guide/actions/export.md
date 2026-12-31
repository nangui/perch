---
title: ExportAction
---

# ExportAction

A button above the list that hands it over as a CSV file.

```ts
import { ExportAction, Schema, Table, TextColumn, TextInput } from "@perchjs/core";
import { PanelResource } from "@perchjs/nest";

@PanelResource({ model: "Order" })
export class OrdersResource implements PanelResource {
  form() {
    return Schema.make([TextInput.make("reference")]);
  }

  table() {
    return Table.make()
      .columns([
        TextColumn.make("reference").searchable(),
        TextColumn.make("total").money("EUR"),
        TextColumn.make("placedAt").dateTime({ timezone: "Europe/Paris" }),
      ])
      .headerActions([ExportAction.make()]);
  }
}
```

It goes among the header actions of a resource's table. On a row, on a selection or in a
relation manager it stops the boot.

## What is in the file

**The rows the list is showing**, on every page of it: the same search, the same filters,
the same order. Deleted rows are in it when the list shows them.

**Every column this reader is given**, including the ones they have switched off. A column
that [`.visible()`](../tables) refuses them is absent, heading and all.

**The value and not how the list draws it**, because a file is usually on its way to a
program that adds things up:

| In the list | In the file |
|---|---|
| € 1,234.50 | `1234.5` |
| a check or a cross | `true` or `false` |
| a badge | the value it holds |
| 14 Jul 2026, 22:05 | `2026-07-14 22:05:00`, with the zone in the heading |
| a day, 14 Jul 2026 | `2026-07-14` |
| a picture | its address |
| a placeholder | nothing |

A date is written in the zone its column names, and in UTC where it names none.
A column with `.date()` holds the day alone, and its heading names no zone.

## Who may take it

Whoever may list the resource, unless the action says otherwise:

```ts
import { ExportAction } from "@perchjs/core";

export const forAccounts = ExportAction.make().authorize(
  (user) => (user as { role: string }).role === "accounts",
);
```

This guard is about the reader alone: a list has no record in hand, so the second argument
is empty. It is asked when the file is, and a refusal is a 404. **The button is still
drawn**, so somebody refused presses it and is told the list could not be exported.

A resource that declares `can.view` decides row by row, and has no list and no export.

Nothing keeps a record of who exported what. If you have to know, write it down in
`.authorize()`.

## How many rows

Ten thousand, and `.limit()` changes it. A list with more is **refused and not cut**: the
page says how many rows a file holds and asks for a filter. A file that stops early looks
exactly like one that does not.

The rows are read at once and held in memory while the file is made. Measured over
PostgreSQL with four short columns and one relation:

| Rows | Time to read | Memory |
|---|---|---|
| 10,000 | 0.2 s | about 40 MB |
| 50,000 | 0.3 s | about 90 MB |

Memory follows the width of a row, so a table showing a long text wants a lower limit. A
column with a [`.value()`](../columns/text) runs it once for each row.

## Opening it in Excel

Accents are read properly without anything to choose. The separator is the part to decide:
**where a comma marks the decimals, as in French or German, Excel expects a semicolon** and
puts a file separated by commas in a single column.

```ts
import { ExportAction } from "@perchjs/core";

export const forExcel = ExportAction.make().delimiter(";");
```

A tab and a `|` are accepted too. A table may offer two exports, told apart by
[`.name()`](../actions).

### A text that looks like a formula

A spreadsheet runs a cell that starts with `=`, `+`, `-` or `@`, and what your rows hold was
often typed by a stranger. Such a text is written with an apostrophe in front, which tells
the spreadsheet to leave it alone. A number is never touched, negative or not.

- **A telephone number** written `+33…` gets one too. Without it Excel reads a number and
  drops the plus. A program reading the file has to strip it.
- **The separator matters here as well.** A file separated by commas and opened by an Excel
  that expects semicolons is cut in other places than the ones that were checked, so a text
  holding `;=` can still end up at the start of a cell. Give those readers the separator
  they expect.
