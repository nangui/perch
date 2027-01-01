---
"@perchjs/prisma": patch
---

A list whose rows require a soft-deleted model opens. An order with a required `customer`, where `Customer` has a `deletedAt`, answered 500 as soon as one of its columns showed the customer: Prisma takes no `where` on a required relation. A deleted customer is left out of the row, as it already was on an optional relation, and the "Only deleted" filter now shows what each deleted row belongs to.
