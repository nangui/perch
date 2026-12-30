---
"@perchjs/core": minor
"@perchjs/nest": minor
"@perchjs/ui": minor
---

Say when a value changed while a form was open. A save wrote every field the form held, so whoever saved second put back what the first had just changed, and both were told it was saved. A form now carries a digest of each value it opened on: a save that finds another value in the record is refused once, with a message on each field that moved, and goes through when it is sent again.

`opened` holds `rows` and `marks`. A request to the save route that sends no marks is written as before.
