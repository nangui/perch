---
"@perchjs/core": patch
---

A date can be cleared. Emptying a `DateTimePicker` and saving answered 500, because the empty text of the box went to the column. It is now written as `null`, which is also what `mutateFormDataBeforeCreate` and `mutateFormDataBeforeSave` are given, and over a column that takes no `null` it is "This field is required." on the field. An optional date with a `.minDate()` was refused as too early once cleared, and is not any more.
