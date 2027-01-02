# ADR 0052 — Whose hooks write a row in a tab

**Status:** accepted · **Scope:** Perch (`@perchjs/nest`)

## Context

A resource may shape what is written (`mutateFormDataBeforeSave`), write the row itself (`handleRecordUpdate`), or ask to be told of it (`afterSave`). An application with domain logic uses these to keep its rules in a service.

A relation manager writes rows of another model from a tab under a record. It called none of these hooks, so a rule held on the orders page was skipped on the orders tab of a customer. The first outside reader to ask about `handleRecordUpdate` named this as the thing to cover next, because it is easy to forget.

ADR 0021 settles what scopes a manager and who may act in it. It says that the child's own resource and the manager "do not consult each other", and says it of permissions. Nobody had decided it for writes.

## What verification established

Read in this repository on 2 January 2027.

1. **A delete already follows the model.** `beforeDelete` and `afterDelete` are asked of every resource standing for the row's model, whichever screen it was deleted from, tabs included. Only adding and editing went past.
2. **The gap stores a password as it was typed.** The guide's own example hashes in `mutateFormDataBeforeSave`. A tab with a password field writes what the reader typed.
3. **A hook already receives partial data.** A cell written from a table is a save of one field, and the contract of these hooks says so.
4. **Several resources for one model is ordinary.** Being told of a write can be shared. Shaping or doing it cannot: the second would undo or repeat the first.

## Options

| | What it gives | Kept or not |
|---|---|---|
| **A. Hooks of its own on the manager** | Nothing changes for a panel that runs today, and each tab may differ. | Not kept. The same rule written twice, and the copy somebody forgets is the gap this is about. |
| **B. The child's resource, when the manager names it** | Nothing changes until it is asked for. | Not kept as the rule, for the same reason: forgetting is silent. Kept as the answer to verification 4. |
| **C. The child's resource, by its model** | One rule for a model, on every route. What a delete already does. | **Kept.** |
| **D. The parent's resource** | The screen and the hook are in one class. | Not kept. Its hooks are handed a row of another model. |

## Decision

**1. A row added or edited in a tab goes through the hooks of the resource for the row's model.** The parent's are not called.

**2. Permissions do not move.** ADR 0021 stands: the manager's own policy decides, and the child's is not asked.

**3. Every resource for the model is told; one writes.** It is the one that declares a hook that shapes or writes. Where several do and the tab has a form, the boot refuses until the manager names one with `.writtenBy()`.

**4. The parent's key is handed to the hooks and put back after them.** A service needs to know whose row it is. Shaping cannot move the row to another parent. What a service does in `handleRecordUpdate` is its own.

## Consequences

- **This asks something of whoever upgrades**, so it goes in a minor. A hook that reads a field must allow for a form that does not hold it.
- **A panel with two resources that both write one model may not start** until a line is added. Loud, and at the boot, where the other outcome is a service skipped in silence.
- **Attaching and detaching call nothing**: no row is written.
- **Two writes still go past the hooks, on every screen**: the copy made by `ReplicateAction`, and the option created from a `Select`. They are not about tabs and are not settled here.

## Reopening rule

A panel where one model needs different writing rules under different parents, shown by an application that has it. Option A would then come back beside this rule, and not instead of it.
