---
"@perchjs/core": patch
"@perchjs/nest": patch
"@perchjs/prisma": patch
"@perchjs/ui": patch
---

Edit the rows a repeater already has. The Edit page read its record without them, so a repeater opened empty, and rows sent back to it were written as new ones beside the old. They are loaded with the record now, at any depth, in one read, and what the list stops naming is deleted. A save that adds a row opens the form again, so the row is edited under the key it was given rather than replaced on the next save.

A row whose fields sit in a `Grid` or a `Section` was not drawn, and its fields were not written. It is both now.

`mutateFormDataBeforeFill` receives those rows with the record, and the form opens on the rows it returns. Relations loaded as lists come back ordered by their key.
