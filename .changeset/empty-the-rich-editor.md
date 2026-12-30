---
"@perchjs/ui": patch
---

Empty the rich editor when the server says its document is empty. It kept drawing the old text over a value that was already blank.
