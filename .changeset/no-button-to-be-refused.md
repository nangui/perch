---
"@perchjs/core": patch
"@perchjs/nest": patch
"@perchjs/ui": patch
---

A list no longer draws the buttons its reader is refused. Create, Edit, Delete, Restore, Replicate and the rest follow the policies of the resource, and Edit follows `update` row by row. The tabs of a record do the same for Add, Edit, Attach and Detach. Every route still asks again when a button is pressed.

`update` is now asked for each row a list shows, so keep queries out of it.
