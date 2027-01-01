---
"@perchjs/ui": patch
---

What a form is told is said where and when it happens. "Saved" after an edit showed nothing on the page, and came up later on whatever list was opened next; it is now said on the form, and a message that goes with a redirect is read by any page and not only by a list. A server that answered with an error was reported as "Could not reach the server": the form now tells a failure of the server, a refusal, a session that ended and a server nobody reached apart, in a dialog as well, where it said nothing. "Try again" after a save that failed saves again. A `send` or a `save` of your own says the server answered by throwing the new `ServerError`.
