---
title: Relation managers
---

# Relation managers

A customer has orders, and somebody looking at the customer wants them there. A relation
manager is that list: a tab under the record's Edit page, with its own table, its own form
and its own policies.

```ts
import { DeleteAction, Schema, TextColumn, TextInput } from "@perchjs/core";
import { PanelResource, RelationManager } from "@perchjs/nest";

@PanelResource({ model: "Customer" })
export class CustomersResource implements PanelResource {
  form() {
    return Schema.make([TextInput.make("name").required()]);
  }

  relations() {
    return [
      RelationManager.make("orders")
        .label("Orders")
        .table((table) =>
          table.columns([
            TextColumn.make("reference").searchable(),
            TextColumn.make("total").money("EUR"),
          ]),
        )
        .form((schema) => schema.schema([TextInput.make("reference").required()]))
        .actions([DeleteAction.make()]),
    ];
  }
}
```

`"orders"` is the name of the list on your Prisma model, `orders Order[]`, and not the name
of the other model. The application does not start on a name the model does not have.

The rows of a tab are read when it is opened, so a record with six tabs costs no more to
open than a record with one.

## Adding and editing

**With a `.form()`** the tab draws **Add** above the list and **Edit** on each row. Both open
the form in a dialog and save that one row. Without it the tab lists, and offers the actions
you declared.

Leave the column that points at the parent, `customerId` here, out of the form. The server
fills it from the address, and the application does not start where a form declares it.

## Rows that are joined rather than owned

Where neither model holds the other's key, `tags Tag[]` on one side and `posts Post[]` on the
other, a row belongs to nobody: it is joined to this record or it is not. The tab then draws
**Attach** and **Detach** in place of Add and Edit, and the row itself is never changed.

```ts
import { DetachAction, TextColumn } from "@perchjs/core";
import { RelationManager } from "@perchjs/nest";

export const tags = RelationManager.make("tags")
  .table((table) => table.columns([TextColumn.make("name")]))
  .actions([DetachAction.make().requiresConfirmation()]);
```

Detach is drawn whether you declare it or not. Declare it to have it ask first. A form, or
any other action, is refused on such a relation when the application starts.

## Who may do what

The reader has to be allowed to `view` the parent. What they may then do in the tab is the
manager's own `.authorize()`, and **not the policies of the other model's resource**. Without
it, whoever sees the parent may add, edit and delete in the tab.

```ts
import { RelationManager } from "@perchjs/nest";

interface Reader {
  readonly role: string;
}

export const orders = RelationManager.make("orders").authorize({
  create: (user) => (user as Reader).role === "admin",
  delete: (user) => (user as Reader).role === "admin",
  // The second argument is the parent, the customer, and not the order.
  update: (user, customer) =>
    (user as Reader).role === "admin" ||
    (customer as { readonly open: boolean }).open,
});
```

`attach` and `detach` are asked for a joined relation.

## The hooks of a resource do not run here

A tab writes its rows itself. `mutateFormDataBeforeSave`, `handleRecordUpdate` and the rest
belong to the resource that declares them, and adding, editing or deleting a row in a tab
calls none of them: neither the parent's nor those of the other model's resource.

Where a rule has to hold for every order, keep it out of reach of this. Leave `.form()` off
the manager and declare no delete, so that orders are changed on their own page where the
hooks run, or put the rule in the database.

## A tab or a repeater

Use a [repeater](./fields/repeater#repeater-or-relation-manager) for a few rows that make
sense only inside the record, and are saved with it. Use a manager for a list somebody
browses, searches and acts on.
