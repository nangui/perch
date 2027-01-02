---
"@perchjs/nest": minor
---

`.writtenBy()` on a relation manager names the resource that writes the rows of its tab, where two resources for one model would.

Breaking: a row added or edited in a tab goes through the hooks of the resource for its own model. An order edited under its customer was written straight to the database, past the service that `handleRecordUpdate` calls and past a hook that hashes a password.
