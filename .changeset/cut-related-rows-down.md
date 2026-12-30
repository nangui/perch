---
"@perchjs/nest": patch
---

Send only the columns a table declared through a relation. A column on `country.name` sent the browser the entire related row: the server kept the first segment of the path and everything under it, so whatever else that model holds, a password hash or an amount nobody displays, was in the response of every list and of every relation manager. A related row is now cut down to the paths the columns name, at any depth. `visibleKeys` returns whole paths (`country.name`) where it returned their first segment (`country`).
