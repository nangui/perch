---
"@perchjs/core": minor
"@perchjs/nest": minor
---

Keep a stored password out of the form. A field declared `.password()` carried what the row holds into the Edit page, a hash in the source of the page, and the browser sent it back on every save: a hook that hashes what arrives then hashed the hash, and changing somebody's name locked them out. The field now holds what was typed and never what is stored, on the Edit page, a page of its own or under a record, a relation manager's form and a repeater's rows. On an edit a blank one means unchanged, so it is not required, not judged and not written, unless the row has none yet. A writable column over a password field stops the boot.

Accounts whose hash was hashed again cannot be recovered and need a password reset. The upgrade guide says what else to look at.
