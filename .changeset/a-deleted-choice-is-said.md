---
"@perchjs/core": patch
---

A `Select` over a relation says "Deleted record" where the record it chose was deleted since. It said "No options available", or showed the bare key, as if nothing had been chosen. The name is not given, because who may see deleted records is decided by the `viewDeleted` policy. Saving keeps the choice until somebody picks another.
