---
"@perchjs/core": patch
---

Saving a `Select.relationship()` on a row that no longer exists is a message on the field. The request used to fail with a 500, which is what somebody met when the row was deleted while their form was open. `validationMessages({ exists })` words it.
