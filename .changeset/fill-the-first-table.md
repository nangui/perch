---
"@perchjs/cli": minor
---

`perch resource` writes a table worth opening. Up to six columns, in the order a row is recognised by: its name, what is unique, who it belongs to, its state, its dates. The name and what is unique are searched, an enum and a switch each get a filter, and a row can be deleted, or restored where the model deletes softly. A column that reads as a secret, a token or a key for instance, is left out with a comment saying so.
