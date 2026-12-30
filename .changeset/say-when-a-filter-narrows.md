---
"@perchjs/core": minor
"@perchjs/nest": minor
---

Say when a filter with a form of its own narrows the rows. Its fields hold their defaults before anybody uses it, so the values alone could not tell a filter at work from one at rest. A `SchemaFilter` on the wire now carries `narrows: true` when its query asked for something.
