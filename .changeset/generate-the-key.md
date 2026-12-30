---
"@perchjs/cli": patch
---

Generate a relation as a field the panel accepts. `perch resource` wrote `Select.make("country").relationship("country", "name")`, a field named after the relation, and the boot refuses a field that names no column: any model with a to-one relation got a resource that stopped the application. It writes the foreign key now, labelled after the relation, `Select.make("countryId").label("Country").relationship("country", "name")`. A relation this model has no column for, the far half of a one-to-one, or one held by several columns is a comment saying so.

A resource already generated has to be corrected by hand, or generated again with `--force`.
