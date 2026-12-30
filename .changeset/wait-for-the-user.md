---
"@perchjs/nest": patch
---

Wait for a `UserResolver` that returns a promise. It was handed on as the user: a role read off it was `undefined`, and a policy asking whether there was a user at all said yes to somebody signed out. The panel now waits for it once per request, before the route runs, and not at all for its own assets. A resolver that rejects ends the request instead of serving the page.
