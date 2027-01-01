---
"@perchjs/core": patch
"@perchjs/nest": patch
"@perchjs/prisma": patch
---

A number typed in a form is saved. The browser sends it as text, which Prisma refuses for a column of numbers, so a save that changed one failed with a 500. It is now written as its column types it, an emptied box as `null`, and a number the column cannot hold is a message on its field.
