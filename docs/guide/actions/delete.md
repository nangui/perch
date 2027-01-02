---
title: DeleteAction
---

# DeleteAction

Removes a record, or hides it where the model soft-deletes.

```ts
import { DeleteAction, Schema, Table, TextColumn, TextInput } from "@perchjs/core";
import { PanelResource } from "@perchjs/nest";

@PanelResource({ model: "Post" })
export class PostsResource implements PanelResource {
  form() {
    return Schema.make([TextInput.make("title")]);
  }

  table() {
    return Table.make()
      .columns([TextColumn.make("title")])
      .actions([DeleteAction.make()]);
  }
}
```

## It already confirms, and it is already destructive

Both are on before you touch it: the button is styled as dangerous and the reader is
asked before anything happens. You do not add `.requiresConfirmation()` or `.danger()` to
this one, and you would have to say so explicitly to take either off.

The question names what would go: "Delete this record?" over the first two words the table
shows of the row, or "Delete 3 records?" over a selection. To ask it in your own words, give
`.requiresConfirmation()` a `heading`, a `description` or a `confirmLabel`. What you write
is used as it is.

## What it does depends on the model

On a soft-deleting model it puts a mark on the row and [`RestoreAction`](./restore) lifts
it. On any other it is gone. The route knows which, so the resource does not declare it
twice.

For the operation nothing undoes, see [`ForceDeleteAction`](./force-delete).

## A row others still use stays

Where the database keeps a row because others point at it, a product an order holds for
instance, the reader is told so and nothing is deleted. Of several rows selected, one that
is still used keeps them all. The message does not say what uses them: somebody who may
delete a product may have no right to see the orders.

What happens to those others is the `onDelete` of the relation in your Prisma schema.
`Cascade` deletes them too and `SetNull` leaves them without it.

## Its files go with it

What a [`FileUpload`](../fields/file-upload#when-the-record-is-deleted) put in your store is
removed once the row is gone, and kept while the row is only marked.

## It asks the `delete` policy

Not `edit`. Every other built-in that runs asks its own question too, and a custom action
asks `edit` unless you authorize it yourself.
