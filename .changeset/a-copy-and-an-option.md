---
"@perchjs/nest": minor
---

Breaking: `ReplicateAction` writes its copies through `handleRecordCreation`, with `beforeCreate` and `afterCreate` around each, and an option made with `.createOptionForm()` goes through every hook of a create. Both were written straight to the database, past the service of the resource.
