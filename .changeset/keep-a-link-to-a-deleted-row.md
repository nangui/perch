---
"@perchjs/nest": patch
---

A list no longer answers 500 to a link whose filter names a row that has been deleted. It narrows to what the link asked for, and a key no row could have, such as `abc`, narrows nothing. The same key in a form's select no longer takes the form down, and a record's address past what its key can hold answers 404. A `BigInt` key larger than a JavaScript number is read by its digits, where it was rounded to the key of another row.
