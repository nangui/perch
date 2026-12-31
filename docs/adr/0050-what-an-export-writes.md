# ADR 0050 — What an export writes

**Status:** accepted · **Scope:** Perch (`@perchjs/core`, `@perchjs/nest`, `@perchjs/ui`)

## Context

PRD 08 §4 asks for an `ExportAction`: "CSV/XLSX of the filtered result, queued beyond a threshold". PRD 07 §8 asks for the CSV alone.

Writing the file is the easy half. A list shows a hundred rows at most, and an export hands over all of them at once, in a file that leaves the panel and is opened by a program that may run what it finds. Who may take it, what is in it, and how much of the application it may occupy are what has to be settled first.

## What verification established

Read in this repository on 31 December 2026, and measured through `PrismaDataAdapter` on PostgreSQL 17, over a table of 200,000 rows sorted on a column with no index, four columns and one relation loaded.

1. **One read is cheaper than many.** The longest block is how long nothing else in the process could run.

   | Rows | How | Time | Memory added | Longest block |
   |---|---|---|---|---|
   | 10,000 | one read | 0.18 s | 41 MB | 20 ms |
   | 10,000 | pages of 1,000 | 0.44 s | 20 MB | 9 ms |
   | 50,000 | one read | 0.26 s | 91 MB | 85 ms |
   | 50,000 | pages of 1,000 | 2.9 s | 29 MB | 9 ms |

2. **Pages are also less true.** Each is a query of its own, so a row added or deleted between two of them puts another row in the file twice, or in neither. The port has no way to hold one view of the table across several reads.

3. **There is no queue.** Nothing in the seven packages runs a job, stores its result or tells a reader it is ready. BullMQ needs Redis, which no Perch application is asked for today.

4. **What a list may show is already worked out for each reader**: columns a policy refuses are dropped before the rows are read, computed columns are computed, and a row is rebuilt from the declared paths alone. Deleted rows need `viewDeleted`.

5. **Some resources cannot be listed at all.** One that declares `can.view` decides row by row, and its list answers 404.

6. **A list may be paged through today**, a hundred rows at a time and down to the ten thousandth. An export gives a reader nothing they could not collect. It does make collecting it one press.

7. **A spreadsheet runs what a cell starts with.** OWASP names `=`, `+`, `-`, `@`, tab, carriage return and line feed, with the full-width forms of the first four. It adds that no treatment is safe for every spreadsheet and every other program that reads the file.

8. **Filament's own answer**, from its version 5 documentation: an exporter class declares its columns, each chunk of a hundred rows is written by a queued job, the reader is notified when the file is ready, and the delimiter is a comma unless the exporter says otherwise.

## Options

| | What it gives | Kept or not |
|---|---|---|
| **A. One read, one answer, and a limit** | A file that is one view of the table, with nothing to install. | **Kept.** |
| **B. Pages of rows, sent as they are read** | Any size, in constant memory. | Not kept. Verification 2: a file with a row missing says nothing about it, and a file cut short by an error halfway looks finished. |
| **C. A queue** | Any size, and a reader who may leave the page. | Not now. It needs Redis, a place to keep files, a way to say one is ready and a rule for who may fetch it: four things to build for a size nobody has asked for yet. |
| **D. The file written in the browser, from the rows it has** | No route. | Not kept. The browser holds one page. |

## Decision

**1. An export is asked for.** `ExportAction.make()` goes among a table's header actions. A table without one has no button and its route answers 404: verification 6 is why it is never there by default.

**2. Three questions are asked when the file is, on the server**: whether this reader reaches the resource, whether it may be listed, and what the action's own `authorize` says. A refusal is a 404, as for any action.

**3. It exports what the list is showing**: the same search, filters, sort and deleted rows, read from the same query string by the same code. Two readings of a filter would end with a file that does not match the screen it came from.

**4. It carries every column this reader may see, in the table's order**, those they have switched off included. Hiding a column makes room on a screen, and a file has room. A column a policy refuses is absent, heading and all. The primary key is not added where no column shows it.

**5. A cell holds the value and not its presentation.** A number has no currency, no grouping and a full stop for its decimals. A `Decimal` keeps every digit. A boolean is `true` or `false`, an enum is its stored value, and an empty cell is nothing rather than a placeholder. A date is `2026-12-31 22:05:00`, which a spreadsheet reads as a date, in the zone its column names or in UTC, and the heading says which.

**6. A text that a spreadsheet would run is preceded by an apostrophe.** Every character of verification 7 counts. It applies to text only, so a negative number stays a number. There is no option to turn it off.

**7. The file is UTF-8 with a byte order mark**, quoted as RFC 4180 says, separated by commas. `.delimiter(";")` changes that for the readers whose Excel expects a semicolon, as it does in French. No guess is made from the browser's language: the same press would give two people two files.

**8. Ten thousand rows, in one read.** `.limit()` moves it, and its documentation gives the table above. **Past the limit the export is refused and not cut**: the message gives the limit and asks for a filter. A file that stops early looks exactly like one that does not.

**9. It is a `GET`**, since it changes nothing, with `no-store` and as an attachment. The panel fetches it and hands it to the browser, so a refusal is a message on the page and not a page of its own.

**10. Deliberately not here**, each named so a reader learns it was decided rather than forgotten: XLSX, which needs a library; the queue; choosing columns before exporting; exporting only the ticked rows; a relation manager's table; and import, which is a decision of its own.

## Consequences

- **PRD 08 §4 is met for CSV and not for XLSX or the queue.** Both stay in it.
- **Memory follows the width of a row.** The figures are for short ones. A table that shows a long text wants a lower limit, and the guide says so beside `.limit()`.
- **The apostrophe is part of the file.** A telephone number written `+33…` gains one. Without it Excel reads a number and drops the plus, and a program reading the file has to strip it.
- **Computed columns run once for each row**, so one that is slow for a page of twenty-five is slow four hundred times over. The guide says that too.
- **Nothing records who exported what.** An application that has to know writes it in `authorize`, or from a middleware on the route.

## Reopening rule

**One:** an application needs more rows than it can hold in memory. Then options B and C are priced again, and B needs the port to hold one view across reads first.

**Two:** a queue arrives for something else. Then most of what option C costs has been paid.

**Three:** XLSX is asked for by somebody the CSV failed. Dates and accents are handled here, so what failed is worth knowing before a library is chosen.

Does not reopen this: that another panel exports a million rows, or that an apostrophe is unwelcome in a file nobody opens in a spreadsheet.
