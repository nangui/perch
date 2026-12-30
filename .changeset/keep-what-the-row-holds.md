---
"@perchjs/core": patch
---

Keep the stored value of a field that declares a `.default()` when its record is edited. A save drops what a disabled or read-only field sent, which is the boundary doing its job, and the default then filled the gap as if the column were empty: on a post stored as `published`, editing the title wrote `status: "draft"` through `TextInput.make("status").default("draft").disabled()`. The record is asked first now, and a default fills only what the record has no column for. A row added to a repeater during an edit still gets its defaults. A column the record holds as null stays null, where a disabled field used to write its default into it.
