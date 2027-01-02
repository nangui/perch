---
"@perchjs/nest": patch
---

Replacing or clearing a file keeps it while another record still shows it. A copy made with `ReplicateAction` names the same file as its original, and changing the picture of one deleted it from the store for both. The same goes for a row removed from a `Repeater`. A store that fails to remove the old file is logged, where it used to answer an error for a save that had been written.
