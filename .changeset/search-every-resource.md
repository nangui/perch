---
"@perchjs/core": minor
"@perchjs/nest": minor
"@perchjs/prisma": minor
---

Search every resource at once, on the server. `GET {path}/api/search?search=…` answers with the menu entries whose name holds the term and with up to five records of each resource, read from the columns its table declares `.searchable()`. Who may list a resource decides whether it is searched, and every result leads to a page its reader can open. `globalSearch` on a resource says how its results read, or `false` to leave it out.

`Query` takes `count: false`, for a caller that will not read `total`. An adapter that ignores it is slower and not wrong.
