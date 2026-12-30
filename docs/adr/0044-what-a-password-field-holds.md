# ADR 0044 — What a password field holds

**Status:** accepted · **Scope:** Perch (`@perchjs/core`, `@perchjs/nest`, `@perchjs/cli`)

## Context

An Edit page over a form with `TextInput.make("password").password()` puts the stored value in the page. Where the application hashes its passwords, that is the hash, in the source of a page, readable by anyone who may edit the row.

The browser then sends it back, because a form submits everything it holds. The resource hashes what arrives, as the guide tells it to, so changing somebody's name replaces their password with the hash of its hash and they cannot sign in again. Nothing reports it: the save answers "User saved".

The field already knows half of this. `.password()` sets `dehydrateWhenEmpty: false`, and its comment says why: *"A blank password must not overwrite the stored hash with ""."* On an edit it is never blank, because the row filled it.

## What verification established

1. **The page carries it and the save hashes it again.** Measured through the real routes, with the guide's `mutateFormDataBeforeSave`: the page contains `STOREDHASH`, and saving a new title with the state it was given writes `password: "HASH(STOREDHASH)"`.

2. **A save that leaves the path out does the right thing.** The same request without `password` writes the title alone. The write half needs no new rule, only a form that was not given the value.

3. **A form opened blank could not be saved.** With `.required()`, the save above answers "This field is required." With `.minLength(8)`, a password typed and then cleared answers "Must be at least 8 characters." Both are right on a create and wrong on an edit, where blank means unchanged.

4. **What the reader typed has to keep coming back.** `/state` answers with the whole state, and the client then forgets its own copy of what it sent and shows the server's. A server that withheld the path altogether, as it does for a `Hidden`, would empty the box the first time any live field made a round trip.

5. **The row becomes form state in more than one place.** The Edit page, a page declared under a record, a relation manager's form, and the rows a repeater seeds each copy the record in. The cycle also reads the row for a field that declares a `.default()`.

6. **A cell shows it too.** A writable column draws what the row holds, and `/cell` answers with what the row holds after the write, which past a hook is the new hash.

7. **The generator drops the field instead.** `perch resource` writes `.password().dehydrated(false)`, which is "never saved" where PRD 01 §3.2 asks for "not saved if empty". A generated form asks for a password and throws it away. Taking that call out on its own would store it in clear, since the generated file hashes nothing.

## Options

| | What it gives | Kept or not |
|---|---|---|
| **A. Say so in the guide** | No code. A hook that compares before hashing. | Not kept. It repairs the second symptom, in every application separately, and the hash is still in the page. |
| **B. Send a mask in its place** | The box looks filled in. | Not kept. The mask has to be recognised on its way back, and a reader who edits it instead of replacing it saves part of a mask as a password. |
| **C. Never send the path, as `Hidden` does** | One line in the serialiser, over every route. | Not kept. Verification 4: it empties the box while somebody is filling in the form. |
| **D. Never take it from the row** | The stored value stays out. The typed one travels like any other. | **Kept.** |
| **E. Hash it here** | Nothing for a host to forget. | Not kept. The algorithm and its cost belong to whatever checks the password at sign-in, and PRD 04 settles that this project is not that. |

## Decision

**1. A password field holds what was typed, and never what is stored.** Wherever a record becomes form state, a field declared `.password()` is left out. This is applied in the core, once, and every opening in verification 5 goes through it. What `mutateFormDataBeforeFill` returns for that path is left out too: a hook that could put it back is a hook somebody writes by spreading the row.

**2. On an edit, blank means unchanged.** Where the row holds a value, a blank password field is not required, runs no rule, is not marked as required on the page, and is not written. Where the row holds none, `.required()` means what it says. A create is unaffected.

**3. On an edit, a password field takes no default.** Filling the blank from `.default()` would replace somebody's password with a constant.

**4. A writable column over a password field stops the boot.** Verification 6. A cell exists to show what a row holds, and this field exists not to.

**5. The generated form saves the field, and refuses until something hashes it.** `perch resource` writes `.password()` without `.dehydrated(false)`, and beside it the two hooks, `mutateFormDataBeforeCreate` and `mutateFormDataBeforeSave`, each throwing an error that says to hash there when a password reaches it. A generated file is meant to work unedited, and this is the one place that gives way: the choice is between a form that fails until it is finished and a table of passwords in clear.

**6. Deliberately not here:** a column or an entry that names the path. `TextColumn.make("password")` is a resource asking for the value to be shown, and it is shown. Nor a field over such a column that never said `.password()`: the declaration is what this reads, never the name.

## Consequences

- **The hash leaves the page**, and a save that touches no password writes none. The guide's hooks become correct as they are written.
- **It is breaking**, so it makes the next release a minor (ADR 0008 §2). A panel that used `.password()` to keep a stored token out of sight behind the reveal button now opens that box empty, and a writable column over one no longer boots. Both go in the upgrade guide.
- **A box that opens empty does not say whether a password is set.** A `.helperText()` can, and the framework adds no wording of its own.
- **A password cannot be cleared through its own field.** That was already so. Removing one is an action, which can also ask first.
- **A password already hashed twice stays broken.** Nothing here can recover it, and the release note has to say those accounts need a reset.
- **A resource that hashes nothing still stores what was typed.** The guide says so. Only a generated file refuses.
- **Any new way of opening a form on a row has to go through the same function.** What holds it is a test that opens a form by each route in verification 5 and looks for the stored value in the answer.

## Reopening rule

**One:** a second kind of field needs its stored value kept back while what is typed goes round, an API key being the likely one. Then this is a property any field can declare, and `.password()` is one use of it.

**Two:** the client keeps its own copy of what was typed across a round trip. Then verification 4 no longer holds, and option C is the smaller rule.

Does not reopen this: wanting to read a stored password in the form. A value somebody needs to read is not a password, and a field without `.password()` shows it.
