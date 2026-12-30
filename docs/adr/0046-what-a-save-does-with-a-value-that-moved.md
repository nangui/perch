# ADR 0046 — What a save does with a value that moved

**Status:** accepted · **Scope:** Perch (`@perchjs/core`, `@perchjs/nest`, `@perchjs/ui`, `@perchjs/testing`) · **Replaces:** decision 6 of ADR 0045

## Context

A form sends every field it holds, and a save writes every one of them. Two people open the same record. The first corrects the title and saves. The second, who has the old title on screen and never looked at it, corrects the body and saves. The old title is back, and both were told "saved".

ADR 0045 met this and left it: the last save wins, because settling it for a repeater alone would have left the form around it behaving otherwise. Its first reopening rule is the panel gaining a way to tell that a record moved since it was read, and it asks for a single rule when that happens. This is that rule. PRD 05 §10 leaves resolving such a conflict out of scope and says a warning is enough. There is no warning today.

## What verification established

Measured on PostgreSQL through the real routes: a form is opened, another write lands, and the form is saved.

1. **Another field is put back.** One person changes the title, the other the body. The title returns to what it was. The answer is "Post saved".

2. **The same field is replaced without a word**, to the person who wrote first or to the one who wrote second.

3. **A cell written from the table is undone** by a form somebody had open, whatever that form was opened for.

4. **A relation manager's form does the same**, and so does a repeater: a save that changed the author's name put back the title of a post.

5. **Most models have no version to compare.** Of the 24 models in this repository's schemas, one has an `@updatedAt`. The IR does not single it out either: it is one more value produced at write.

6. **Sending the opened values back does not fit.** A body of 60,000 characters saves and one of 120,000 is refused with a 413, the parser's default limit. A form holding the first would send it twice.

7. **A mark for each value does.** Eleven characters of a digest for each of 40 fields is 951 bytes, and computing them takes less than a tenth of a millisecond with a 60 kB text among them. A repeater of 40 rows and three fields carries 3.9 kB, about as much as its own state.

8. **A page is saved more than once.** After a save it stays where it is, and saving again has to go through. Compared with what the page first opened on, the reader's own first save would look like somebody else's.

## Options

| | What it gives | Kept or not |
|---|---|---|
| **A. Leave it** | Nothing to build. | Not kept. It is the one place where the panel says "saved" and undoes somebody's work. |
| **B. Compare a version column** | One value on the wire, and a condition the database can check. | Not kept. It asks for a column most models do not have, says that a row moved and not what moved, and a repeater's rows do not touch their parent's. |
| **C. Write only what the reader changed** | Two people on two fields never meet. | Not kept. The row ends up holding a combination nobody saw and no rule judged: one moves the start date, the other the end date, and each form was valid. |
| **D. Send back the values the form opened on** | Everything needed to compare. | Not kept, for verification 6. |
| **E. Send back a mark of each value** | The same comparison, field by field, at a fixed size. | **Kept.** |
| **F. Lock the record while it is open** | Nobody meets anybody. | Not kept. A tab left open locks a row, and it takes a session the panel does not have. |

## Decision

**1. A form opened on a record carries a mark of each value it was given.** A mark is a short digest, computed by the server, for each visible field a save would write, the fields of a repeater's rows included. It travels in `opened`, with the row keys that are already there, and the client returns it and never reads it.

**2. A save compares three things for each field**: the mark, the value stored now, and the value sent. A field moved if what is stored no longer matches its mark. The reader changed it if what they sent does not match it either. Where both arrived at the same value there is nothing to say.

**3. A field that moved refuses the save, once.** Nothing is written, and each field that moved says so.

- **The reader had not changed it:** the form takes the stored value, and the message asks them to look at it before saving again.
- **The reader had changed it:** what they typed stays, and the message says that saving again replaces what somebody else wrote.

**4. Saving again goes through.** The refusal carries new marks, so the second save is judged against what the reader has now been told about. It is refused again only if something moved again. The form is validated with the values it now shows, so what reaches the row is something one person saw whole.

**5. A save that was written answers with new marks too.** That is what lets the same page be saved twice.

**6. The message says that a value moved, not to what and not by whom.** The panel does not know who, and a stored value may be a key, a document or a file. A field the reader left alone shows the new value anyway.

**7. A password field carries no mark.** It never shows what is stored (ADR 0044), and a digest of it would be something about it. Neither does a field whose value the payload leaves out.

**8. Without a mark, a value is written as it is today.** That covers a script calling the save route, and a field that appeared after the form was opened. Here silence keeps the present behaviour, where ADR 0045 made it delete nothing: refusing every caller that sends no marks would break all of them to warn none.

**9. Deliberately not here:**

- **A cell written from a table.** It sends one value, which is the one the reader means to replace.
- **The form of an action or of a page of its own.** The author writes those, and only they know against what.
- **A row the reader removed and somebody else edited.** It is deleted. Removing a row is a decision about the row, not about what is in it.
- **Merging two versions of one text.** That is resolving, which PRD 05 leaves out.

## Consequences

- **The panel stops undoing work in silence.** The price is a second click for somebody whose record moved, and for nobody else.
- **`opened` changes shape**, from a map of row keys to one that holds the keys and the marks. No published version carries it yet, so this costs nothing before 0.6.0 and is a breaking change after it.
- **Two saves landing at the same instant can still overwrite each other.** The comparison is made on the row read when the save arrives, and the write follows a moment later. The window goes from as long as a page stays open to the time of one request. Closing it takes a condition on the write, which the `DataAdapter` port has no way to say.
- **A column that a hook fills is not compared**, unless the form also shows it.
- **A relation manager's form follows the same rule**, since it opens on a row.
- **`@perchjs/testing` has to return the marks** the way a browser does, or a test would pass where a reader is refused.

## Reopening rule

**One:** a warning turns out not to be enough, because people save again without reading it and work is still lost. Then showing both values side by side is worth its cost, and PRD 05 has to say so first.

**Two:** the `DataAdapter` port learns to write on a condition. Then the last window closes, and the comparison belongs with the write.

Does not reopen this: a model that has an `@updatedAt`. Two mechanisms for one question is one more than the reader can be told about.
