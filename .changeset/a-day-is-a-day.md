---
"@perchjs/core": minor
"@perchjs/ui": minor
"@perchjs/cli": minor
---

`TextColumn` and `TextEntry` take `.date()`, for a birthday or a due date: the day with no time beside it, in the list, on the record and in an exported file. It reads the day in UTC unless a zone is named, where `.dateTime()` reads the reader's own clock, so a day is the same one for everybody. The generator writes it for a column that holds a day.
