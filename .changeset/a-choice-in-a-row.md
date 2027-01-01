---
"@perchjs/core": patch
"@perchjs/nest": patch
---

A `Select.relationship()` inside a repeater reads the relation of the row. It looked for it on the record the form edits: the form failed with a 500, or, where that record had a relation of the same name, offered the rows of the wrong table. The choices of all the rows are read together.
