---
"@perchjs/core": patch
"@perchjs/prisma": patch
"@perchjs/nest": patch
---

Removing a repeater row that other records still use is said on the repeater, and restoring a record whose value another one has taken since is said in the list. Both answered 500 with no reason. Neither writes anything. An adapter of your own gets the same by throwing `StillUsedError` from `update`, and the new `AlreadyTakenError` from `restore`.
