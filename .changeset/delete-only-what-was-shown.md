---
"@perchjs/core": minor
"@perchjs/nest": minor
"@perchjs/ui": minor
---

Delete only the rows a form was opened on. A repeater's save compared its list with the record as it stood by then, so a row somebody else added while the form was open was deleted by whoever saved next, and one they had deleted came back under a new key. A form now carries the keys it opened on and gives them back: a save deletes among those alone, and is refused, with a message on the repeater, when it names a row that is gone.

A request to the save route that does not send `opened` deletes no row.
