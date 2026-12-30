---
"@perchjs/ui": patch
---

Keep what is typed while a save is on its way. The answer used to put back the value that had been sent and call the form saved: "First and more", typed after pressing Save on "First", became "First" again without a word. What was typed since stays now, marked unsaved, and the next save sends it, whether the first was written or refused. A refusal no longer shows its message under a value typed after the one it is about.
