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

## Writing through your service

A row added or edited in a tab goes through the hooks of **the resource for its own model**.
An order edited under its customer is still an order:

```ts
import type { Row, WriteTree } from "@perchjs/core";
import { Schema, TextInput } from "@perchjs/core";
import { PanelResource } from "@perchjs/nest";

@PanelResource({ model: "Order" })
export class OrdersResource implements PanelResource {
  form() {
    return Schema.make([TextInput.make("reference")]);
  }

  async handleRecordCreation(data: WriteTree): Promise<Row> {
    return await orders.place(data.set ?? {});
  }

  async handleRecordUpdate(record: Row, data: WriteTree): Promise<Row> {
    return await orders.amend(record["id"], data.set ?? {});
  }
}
```

With this resource in the panel, the Orders tab of a customer writes through your service, and
there is nothing to declare on the tab. It is the same for the hooks that
[shape a row](./resources#shaping-what-is-written) and for those that
[are told of one](./resources#being-told-a-row-was-written), a delete included. The hooks of
the customer's resource are not called: no customer was written.

- **What arrives is the form of the tab**, which may hold fewer fields than the one of the
  resource. A hook that reads a field has to allow for its absence.
- **The parent's key is in there too**, `customerId` here. The hooks that shape the data cannot
  change it. A service that writes the row itself should keep the one it is given.
- **The policies stay those of the tab**, as above.

A [copy](./actions/replicate#through-your-service) is written the same way, except that the
hooks that shape a form are not called for it.

### Two resources for one model

One screen for the orders in progress and one for the archive is an ordinary arrangement. Both
are told of a row, and only one can write it. Where both have hooks that shape or write, the
application does not start until the tab names one:

```ts
import { Schema, TextInput } from "@perchjs/core";
import { PanelResource, RelationManager } from "@perchjs/nest";

@PanelResource({ model: "Order" })
export class OrdersResource implements PanelResource {
  form() {
    return Schema.make([TextInput.make("reference")]);
  }
}

export const tab = RelationManager.make("orders")
  .form((schema) => schema.schema([TextInput.make("reference").required()]))
  .writtenBy(OrdersResource);
```

## A tab or a repeater

Use a [repeater](./fields/repeater#repeater-or-relation-manager) for a few rows that make
sense only inside the record, and are saved with it. Use a manager for a list somebody
browses, searches and acts on.
