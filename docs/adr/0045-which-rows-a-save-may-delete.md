# ADR 0045 — Which rows a save may delete

**Status:** accepted · **Scope:** Perch (`@perchjs/core`, `@perchjs/nest`, `@perchjs/ui`, `@perchjs/testing`)

## Context

A repeater sends the ordered list of its row keys, and ADR 0018 makes that list the membership: a row the list stops naming is a row somebody removed. The write reads it against the record, loaded again when the save arrives. Whatever the record holds and the list does not name is deleted.

That was harmless while the record came back without its rows. Now that it carries them, the list is compared with a table that has moved on since the page was drawn. A row another person added in the meantime is not in the list, for the plain reason that the reader never saw it, and a save that changes a name deletes it.

ADR 0018 stands. It says what the list means to the tree. This one says what an absence from it means to the write.

## What verification established

Measured on PostgreSQL through the real routes: a form is opened, another write lands, and the form is saved.

1. **A row added meanwhile is destroyed.** An author with two posts, a third created while the form is open, the form saved as it was opened: two posts are left. The answer is "Author saved".

2. **A row deleted meanwhile comes back.** Its key is no longer in the record, and a key the record does not know is a create. Post 102 was deleted and post 104 appeared, with the same title and nothing else that pointed at it.

3. **A row edited meanwhile is overwritten**, by a save that only changed the author's name. Every row is written with every field, as every column of the parent is.

4. **The list cannot say which of the two happened.** "Removed by the reader" and "never shown to the reader" are the same absence. The request carries nothing else.

5. **The page knows.** The rows it opened on are in the first payload, and nowhere afterwards: each round trip replaces the client's copy with the server's, and the list in it is the reader's by then.

## Options

| | What it gives | Kept or not |
|---|---|---|
| **A. Leave it** | Nothing to build. | Not kept. It is another person's work, deleted without a word to either of them. |
| **B. The client says which rows were removed** | The intention itself, rather than something to infer. | Not kept. The renderer would keep a second record of every removal, right through a remove, a reorder and a refused save, and the two could disagree. |
| **C. The page gives back the keys it opened on** | One value the server wrote and the client returns untouched. It settles both cases, since a key that was opened and is no longer there was deleted by somebody. | **Kept.** |
| **D. A version on the record, and a refused save where it moved** | Covers verification 3 as well. | Not kept here. It needs a column no model is required to have, and adding a child does not touch the parent's. |
| **E. The server remembers what it sent** | Nothing on the wire. | Not kept. It is a session, for a panel that has none and may run as several processes. |

## Decision

**1. A form opened on a record says which rows it opened on.** The payload carries `opened`, a map from each visible repeater's path to the keys it was given, nested repeaters included. It is sent when a form is opened and by nothing else. A round trip and a refused save leave it out.

**2. The client returns it and never reads it.** It holds what the first payload said for as long as the form is open, and sends it beside `state` with a save. It is not state: no field owns it, and it does not go through admission.

**3. A save deletes a row only if it was opened, is still there, and is no longer named.** The record goes on deciding which rows can be reached at all, so a forged key reaches no other parent's row. Forging `opened` gains nothing: the most it can do is what the list alone does today.

**4. A row that was opened, is still named and is no longer there refuses the save.** The error is on the repeater: a row was deleted while the form was open, and has to be removed from it to go on. Nothing is written. Dropping the row in silence would lose what was typed in it, and creating it again undoes what somebody else decided.

**5. Without `opened`, nothing is deleted.** A request written by hand, or a page open since before the upgrade, adds and edits and removes no row. Between a row that should have gone and one that should have stayed, the first can be put right.

**6. Deliberately not here:** two people editing the same value. The last save wins, for a row's fields as for the record's own, and settling that for a repeater alone would leave the form around it behaving otherwise.

## Consequences

- **A save stops deleting what the reader never saw**, and stops bringing back what somebody deleted.
- **The payload grows** by one list of keys for each repeater, once, when the form opens. A form with no repeater carries nothing new.
- **It is breaking for whoever calls the save route directly.** Leaving a key out of the list no longer deletes a row unless `opened` names it. That goes in the upgrade guide, and `@perchjs/testing` has to send it the way a browser does.
- **A relation manager's form follows the same rule**, since it opens on a row and may hold a repeater.
- **`.maxItems()` can be passed by two people adding at once.** It judges the list that was sent, not the table, and a limit that has to hold belongs in the database.
- **The rows somebody else added appear when the form is next opened**, not on the save. The save says nothing about them.

## Reopening rule

**One:** the panel gains a way to tell that a record moved since it was read. Then verification 3 has an answer, and this and that one should be a single rule.

**Two:** a repeater writes something that is not a relation, where a row has no key the database gave it. Then "still there" has no meaning, and decision 3 has to say what replaces it.

Does not reopen this: a script that wants to delete by leaving a key out. It can send `opened`.
