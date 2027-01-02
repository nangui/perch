# ADR 0053 — Which hooks a copy and a created option call

**Status:** accepted · **Scope:** Perch (`@perchjs/nest`)

## Context

ADR 0052 sends the rows of a tab through the hooks of the resource for their model. It names two writes that still went past them on every screen and leaves them open: the copy made by `ReplicateAction`, and the option made with `Select.createOptionForm()`.

## What verification established

Read in this repository on 2 January 2027.

1. **These were the last two.** Every other row a screen adds or edits goes through `createRecord`, `updateRecord` or the path of ADR 0052.
2. **An option already has one owner.** The boot refuses `.createOptionForm()` unless exactly one resource stands for the model, because its policy is asked. Its hooks leave nothing to choose.
3. **An option is a form, and a copy is not.** The first is typed, admitted and validated. The second is a row read from the table.
4. **The guide hashes a password in `mutateFormDataBeforeCreate`.** Called on a copy, it would hash the stored hash.
5. **Copies share one transaction.** A service writes outside it: it has a client of its own.

## Options

For the hooks a copy calls:

| | What it gives | Kept or not |
|---|---|---|
| **A. All of them** | One rule. | Not kept. Verification 4: a copied account nobody can open, and nothing says so. |
| **B. Those that write and those that are told, and not those that shape** | The service is never skipped, and a stored value is not taken for a typed one. | **Kept.** `.beforeReplicaSaved()` already shapes a copy. |

## Decision

**1. An option calls every hook of a create**, on the one resource for its model.

**2. A copy calls `beforeCreate`, `handleRecordCreation` and `afterCreate`, and never `mutateFormDataBeforeCreate`.** From a list, those of that resource, as its Create page does. From a tab, by the rule of ADR 0052, and a tab with a `ReplicateAction` is asked for `.writtenBy()` where one with a form is.

**3. No transaction is opened around a service.** Where the panel writes the copies, all land or none do. Where a service does, each is a write of its own.

## Consequences

- **A service that fails on the third copy leaves two.** The guide says so. An application that wants all or nothing writes its own action.
- **`handleRecordCreation` receives a whole row from a copy**, and a form from everywhere else.
- **It ships with ADR 0052**, in one minor.
- **The rows of a repeater call no hooks of their own.** They are part of their parent's write, and the parent's service receives them.

## Reopening rule

A resource that must tell a copy from a create inside `handleRecordCreation`, and cannot from the row it is handed.
