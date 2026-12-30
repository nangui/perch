---
"@perchjs/ui": minor
---

Write the stylesheet with Tailwind instead of Panda. Nothing you configure changes: the panel still ships one compiled sheet, every `perch-` class and every documented `--perch-` property keeps its name, and no page is drawn differently. The second names the old engine gave the tokens, `--perch-colors-surface` for `--perch-surface` and the like, are gone. They were never documented; a stylesheet that read one reads the short name instead.
