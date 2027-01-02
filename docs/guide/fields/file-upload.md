---
title: FileUpload
---

# FileUpload

A handle in the form, bytes in a store.

```ts
import { FileUpload, Schema } from "@perchjs/core";
import { PanelResource } from "@perchjs/nest";

@PanelResource({ model: "Person" })
export class PeopleResource implements PanelResource {
  form() {
    return Schema.make([
      FileUpload.make("avatar").disk("faces").directory("avatars").image(),
    ]);
  }
}
```

## What the column holds

A key the storage adapter issued. Not a path, and not the file's name.

That is a security decision, not a storage convention. A reader who could choose the path
could choose somebody else's, and a name is theirs to pick and therefore theirs to
weaponise. The key is opaque to everything above the adapter, and turning one back into
an address is the adapter's job alone.

## Disks

A disk is a store you declare when you register the panel, under `disks`. `.disk()` names
which one, and the boot refuses a field naming one that was never declared. A field that
names none uses the one called `default`.

```ts
import { FileUpload, Schema } from "@perchjs/core";
import { PanelResource } from "@perchjs/nest";

@PanelResource({ model: "Invoice" })
export class InvoicesResource implements PanelResource {
  form() {
    return Schema.make([
      // Avatars on one store, invoices on another, without either field
      // knowing what the other is.
      FileUpload.make("pdf").disk("documents").directory("invoices/2026"),
    ]);
  }
}
```

`.directory()` is where committed files land on that disk, and its root where you give
none.

## Writing one

Perch ships no store: yours is a folder, a bucket, or whatever your application already
uses. It is a class with five methods. This one is a folder, and works as it stands:

```ts
// src/admin/folder-disk.ts
import { randomUUID } from "node:crypto";
import { mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type { IncomingFile, StagedFile, StorageAdapter } from "@perchjs/core";

const ROOT = resolve("uploads");

/** The endings this folder will write. Anything else is kept without one. */
const ENDINGS: Readonly<Record<string, string>> = {
  "application/pdf": ".pdf",
  "image/gif": ".gif",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

/** What `stage` hands out, and the only thing `commit` will move. */
const STAGED = /^staging\/[0-9a-f-]{36}(\.[a-z]+)?$/;

export class FolderDisk implements StorageAdapter {
  async stage(file: IncomingFile): Promise<StagedFile> {
    const key = `staging/${randomUUID()}${ENDINGS[file.type] ?? ""}`;
    await mkdir(join(ROOT, "staging"), { recursive: true });
    await writeFile(join(ROOT, key), file.bytes);
    return { key, name: file.name, size: file.bytes.byteLength, type: file.type };
  }

  async commit(key: string, directory: string): Promise<string> {
    if (!STAGED.test(key)) throw new Error("That file was never uploaded here.");
    const kept = key.replace("staging", directory === "" ? "files" : directory);
    await mkdir(dirname(join(ROOT, kept)), { recursive: true });
    await rename(join(ROOT, key), join(ROOT, kept));
    return kept;
  }

  async remove(keys: readonly string[]): Promise<void> {
    for (const key of keys) {
      const path = resolve(ROOT, key);
      if (path.startsWith(ROOT + sep)) await rm(path, { force: true });
    }
  }

  url(key: string): string {
    return `/uploads/${key}`;
  }

  async sweepStaged(olderThan: Date): Promise<number> {
    const staging = join(ROOT, "staging");
    let dropped = 0;
    for (const name of await readdir(staging).catch(() => [])) {
      const path = join(staging, name);
      if ((await stat(path)).mtime >= olderThan) continue;
      await rm(path);
      dropped += 1;
    }
    return dropped;
  }
}
```

Two of its lines are there for safety, and a store of your own needs the same:

- **The ending comes from the type and never from the name.** A name is the reader's to
  choose, and a file called `photo.html` would be served as a page of your site.
- **`commit` takes only a key that `stage` made.** The key comes back from the browser,
  where anybody can write another one.

Declare it where you register the panel:

```ts
// src/admin/admin.module.ts
import { Module } from "@nestjs/common";
import { PanelModule } from "@perchjs/nest";

@Module({
  imports: [
    PanelModule.forRoot({
      path: "/admin",
      resources: [PersonResource],
      dataAdapter: AppDataAdapter,
      disks: { default: new FolderDisk() },
    }),
  ],
})
export class AdminModule {}
```

And serve the folder, since `url()` promises an address and the panel answers at none. In
`src/main.ts`:

```ts
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";

const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.useStaticAssets("uploads", {
  prefix: "/uploads",
  // The browser is not to guess what a file without an ending is.
  setHeaders: (response) => response.setHeader("x-content-type-options", "nosniff"),
});
await app.listen(3000);
```

**Anybody with the address can open
a file served this way**, signed in or not: what has to stay private wants a route behind
your own guards, or a bucket that signs its addresses. Add `uploads` to your `.gitignore`.

[`checkStorageAdapter`](/testing) runs the promises above against a store you wrote.

To show the picture in a list, name the disk on the column too: see
[`ImageColumn`](../columns/image).

## Limits are the route's, not the page's

```ts
import { FileUpload, Schema } from "@perchjs/core";
import { PanelResource } from "@perchjs/nest";

@PanelResource({ model: "Post" })
export class PostsResource implements PanelResource {
  form() {
    return Schema.make([
      FileUpload.make("cover")
        .maxSize(2_000_000)
        .acceptedFileTypes(["image/png", "image/jpeg"]),
    ]);
  }
}
```

A file input's `accept` is a filter over a dialog, and a size check in the page is a
courtesy. Both are gone the moment somebody posts to the upload route directly, which is
where these two are actually enforced.

`.image()` is shorthand for the common set, `image/png`, `image/jpeg`, `image/gif` and
`image/webp`, and is no more permissive than naming them. Media types may carry a `*`
subtype: `image/*` accepts any of them.

## What happens when a reader picks a file

Three steps, and the middle one is the reason there are three.

1. **The bytes go up immediately**, into a staging area. The form has not been saved and
   may never be, so a staged file has to be distinguishable from one that belongs.
2. **The save commits it**, moving it to where it belongs and answering its final key.
   This happens before the row is written, so a failure here means no row at all rather
   than a row pointing at nothing.
3. **A failed save removes what it staged**, and a replaced file's predecessor is dropped
   once the new row is in, unless another record still shows it.

A field that takes no picture, one for a PDF for instance, draws no preview. Once the record
is saved it has a Download button, which goes to the address your store's `url()` answers.

## When the record is deleted

Its files go with it, once the row is gone. They stay while any row of that model still
holds their key: a record that is only marked as deleted, which a restore brings back, or
a copy made with [`ReplicateAction`](../actions/replicate).

**Two kinds of file are not followed.** Rows your database deletes by itself, through a
relation declared `onDelete: Cascade`, were never read by the panel, and that includes the
rows of a [`Repeater`](./repeater) whose parent is deleted. And a record your own code
deletes is yours to clean up after.

## What is left behind

A reader who picks a file and never saves leaves bytes nobody points at. The framework
provides a sweep for those and **does not run it**: a panel does not get to start a timer
in a process it does not own, and three instances behind a load balancer would each start
their own. Scheduling it is yours, and the [deployment guide](/deployment) shows how.

It covers that leftover and, by construction, cannot cover the others. A file
committed while the row write failed sits in its final place, where no age can tell it
from one that belongs. That is found by comparing the store against the column, or not at
all.
