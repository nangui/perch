---
"@perchjs/core": patch
"@perchjs/prisma": patch
"@perchjs/nest": patch
---

Deleting a record that others still use says so, and deletes nothing. It answered 500, and the list said "That did not work" with no reason. An adapter of your own gets the same message by throwing the new `StillUsedError` from `forceDelete`, and from `delete` where it destroys.
