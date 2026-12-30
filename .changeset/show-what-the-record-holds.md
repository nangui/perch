---
"@perchjs/core": minor
"@perchjs/nest": minor
"@perchjs/ui": minor
---

Show what the record holds in every field a browser cannot answer for. On an edit, a field that appeared while somebody was typing came up blank, and a disabled or read-only one went blank at the first round trip, taking with it whatever depended on its value. A required one then refused the save: a form with a `.disabled().required()` field could not be saved at all. The value is read from the record now, through `mutateFormDataBeforeFill`, on the round trips, the save, a table's cells, the option search and the uploads. It is shown and not written, so a save still changes only what was sent. A field somebody has blanked stays blank.

A field shown for the first time is also compared from then on: the round trip answers with its mark in `opened`, and the panel adds it to the ones it has. Removing a row from a repeater that was hidden when the form opened now deletes it.

On a create, and on a page of its own, a field that appears shows its `.default()`.
