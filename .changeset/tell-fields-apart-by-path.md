---
"@perchjs/core": patch
"@perchjs/nest": patch
---

Tell a form's field from one of the same name in a repeater's row. Hiding the row's, or the whole repeater, dropped what was typed in the form's own: with a `title` on both, the save answered that it had worked and the title was not written. A `Hidden` in the row left the form's field blank on the page. Values are kept and withheld by path now.

A `FileUpload` in a repeater's row can take a file. The upload route looked for the field by its name, so a row's was answered with a 404, and it could apply a row's limits to the form's own field. The routes behind a searchable select and the dialog that creates an option had the same confusion where a row's select came first.
