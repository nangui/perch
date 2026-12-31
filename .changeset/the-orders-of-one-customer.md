---
"@perchjs/core": minor
"@perchjs/nest": minor
---

`SelectFilter` takes `.relationship("customer", "name")`, so a list is narrowed to the rows of one other row: the orders of one customer. The first fifty are offered by name, and `.searchable()` finds the rest. They are read when somebody asks for them, at `filters/:name/options` beside the list, so a page costs what it did. The boot refuses a filter whose relation is not held by the column it reads.
