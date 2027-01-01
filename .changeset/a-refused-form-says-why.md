---
"@perchjs/ui": patch
---

A form refused for a field nobody answered says so. Saving an empty create form drew no error at all: the server had sent them, and the form only showed the ones about a field already holding a value. The reader is also taken to the first field refused, through the tab, the section or the repeater row that hides it.
