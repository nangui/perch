---
"@perchjs/core": minor
"@perchjs/nest": minor
---

`ExportAction`, among a table's header actions, exports what the list is showing as a CSV file: the same search, filters and order, and every column its reader is given. Values are written as the row holds them, dates as a spreadsheet reads them, and a text a spreadsheet would run is preceded by an apostrophe. Ten thousand rows at most unless `.limit()` says otherwise, refused past that rather than cut; `.delimiter(";")` is for an Excel that expects one, and `.authorize()` says who may take it.

A column told to read its dates in a time zone that does not exist now stops the boot and is named, as a filter's already did.
