/**
 * What a deleted row leaves in the store, over HTTP.
 *
 * Nothing else can name these files afterwards: the key was in the row, and the
 * sweep only reads the staging prefix. So the action that takes the row takes
 * its attachments, and the cases that matter are the ones where it must not.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type {
  DataAdapter,
  Id,
  Ir,
  ModelMeta,
  Query,
  Row,
  StagedFile,
  StorageAdapter,
} from "@perchjs/core";
import {
  DeleteAction,
  FileUpload,
  ForceDeleteAction,
  Schema,
  StillUsedError,
  Table,
  TextColumn,
  TextInput,
} from "@perchjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PanelAssets } from "./panel-assets.js";
import { PanelModule } from "./panel.module.js";
import { RelationManager } from "./relation-manager.js";
import { PanelResource } from "./resource.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

const COMMENT: ModelMeta = model({
  name: "Comment",
  dbName: "Comment",
  fields: [
    key(),
    scalar("body"),
    scalar("proof"),
    scalar("postId", { type: "Int", isRequired: false }),
  ],
  labelField: "body",
  relations: [
    {
      name: "post",
      type: "one",
      targetModel: "Post",
      relationName: "CommentToPost",
      foreignKeyFields: ["postId"],
      referencedFields: ["id"],
      isRequired: false,
      isList: false,
    },
  ],
});

const POST: ModelMeta = model({
  fields: [key(), scalar("title"), scalar("cover")],
  relations: [
    {
      name: "comments",
      type: "many",
      targetModel: "Comment",
      relationName: "CommentToPost",
      foreignKeyFields: [],
      referencedFields: [],
      isRequired: false,
      isList: true,
    },
  ],
});

let events: string[] = [];
let posts: Row[] = [];
let comments: Row[] = [];
/** Ids carrying a deletion mark, which an ordinary read leaves out. */
let marked = new Set<Id>();
let softDeletes = false;
let stillUsed = false;
let storeDown = false;

class Disk implements StorageAdapter {
  stage(): Promise<StagedFile> {
    throw new Error("not needed here");
  }
  commit(): Promise<string> {
    throw new Error("not needed here");
  }
  remove(keys: readonly string[]): Promise<void> {
    if (storeDown) return Promise.reject(new Error("the store is down"));
    events.push(`remove ${keys.join(",")}`);
    return Promise.resolve();
  }
  url(stored: string): string {
    return stored;
  }
  sweepStaged(): Promise<number> {
    return Promise.resolve(0);
  }
}

class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: [POST, COMMENT] };
  }
  meta(name: string): ModelMeta {
    return name === "Comment" ? COMMENT : POST;
  }
  findMany(query: Query): Promise<{ rows: readonly Row[]; total: number }> {
    const rows = (query.model === "Comment" ? comments : posts)
      .filter((row) => query.deleted === "with" || !marked.has(row["id"] as Id))
      .filter((row) =>
        (query.clauses ?? []).every((clause) =>
          clause.operator === "in"
            ? (clause.value as readonly unknown[]).includes(row[clause.path])
            : row[clause.path] === clause.value,
        ),
      );
    return Promise.resolve({ rows, total: rows.length });
  }
  findOne(name: string, id: Id): Promise<Row | null> {
    const rows = name === "Comment" ? comments : posts;
    return Promise.resolve(rows.find((row) => row["id"] === id) ?? null);
  }
  create(): Promise<Row> {
    throw new Error("not needed here");
  }
  update(): Promise<Row> {
    throw new Error("not needed here");
  }
  async delete(name: string, ids: readonly Id[]): Promise<number> {
    if (softDeletes) {
      for (const id of ids) marked.add(id);
      return ids.length;
    }
    return await this.forceDelete(name, ids);
  }
  forceDelete(name: string, ids: readonly Id[]): Promise<number> {
    if (stillUsed) return Promise.reject(new StillUsedError());
    const stays = (row: Row): boolean => !ids.includes(row["id"] as Id);
    if (name === "Comment") comments = comments.filter(stays);
    else posts = posts.filter(stays);
    events.push(`deleted ${ids.join(",")}`);
    return Promise.resolve(ids.length);
  }
  restore(): Promise<number> {
    throw new Error("not needed here");
  }
  attach(): Promise<void> {
    return Promise.resolve();
  }
  detach(): Promise<void> {
    return Promise.resolve();
  }
  aggregate(): never {
    throw new Error("not needed here");
  }
  groupBy(): never {
    throw new Error("not needed here");
  }
  transaction<T>(fn: (tx: DataAdapter) => Promise<T>): Promise<T> {
    return fn(this);
  }
}

@PanelResource({ model: "Post", slug: "posts" })
class PostResource {
  form(): Schema {
    return Schema.make([TextInput.make("title"), FileUpload.make("cover")]);
  }
  table(): Table {
    return Table.make()
      .columns([TextColumn.make("title")])
      .actions([DeleteAction.make(), ForceDeleteAction.make()]);
  }
  relations(): readonly RelationManager[] {
    return [
      RelationManager.make("comments")
        .table((table) => table.columns([TextColumn.make("body")]))
        .form((form) => form.schema([TextInput.make("body"), FileUpload.make("proof")]))
        .actions([DeleteAction.make()]),
    ];
  }
}

function assets(): PanelAssets {
  const directory = mkdtempSync(join(tmpdir(), "perch-action-up-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  return {
    directory,
    entries: { "panel.js": "panel-a1b2c3d4.js", "panel.css": "panel-e5f6a7b8.css" },
    chunks: [],
  };
}

let app: INestApplication;
let url: string;

beforeEach(async () => {
  events = [];
  posts = [
    { id: 1, title: "First", cover: "covers/1" },
    { id: 2, title: "Second", cover: "covers/2" },
    { id: 3, title: "Bare", cover: null },
  ];
  comments = [{ id: 10, body: "Seen", proof: "proofs/10", postId: 1 }];
  marked = new Set();
  softDeletes = false;
  stillUsed = false;
  storeDown = false;

  const moduleRef = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        resources: [PostResource],
        dataAdapter: MemoryAdapter,
        disks: { default: new Disk() },
        assets: assets(),
      }),
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  app.useLogger(false);
  await app.listen(0);
  url = await app.getUrl();
});

afterEach(async () => {
  await app.close();
});

const press = async (
  at: string,
  ids: readonly Id[],
): Promise<{ status: number; processed: unknown }> => {
  const response = await fetch(`${url}/admin/api/posts/${at}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  const body = (await response.json()) as { processed?: unknown };
  return { status: response.status, processed: body.processed };
};

describe("deleting a row with an attachment", () => {
  it("drops the file, once the row is gone", async () => {
    await press("actions/DeleteAction", [1]);

    expect(events).toEqual(["deleted 1", "remove covers/1"]);
  });

  it("drops a whole selection's in one call, and asks nothing for a bare row", async () => {
    await press("actions/DeleteAction", [1, 2, 3]);

    expect(events).toEqual(["deleted 1,2,3", "remove covers/1,covers/2"]);
  });

  it("reaches a child's, whose field only the manager declares", async () => {
    await press("1/relations/comments/actions/DeleteAction", [10]);

    expect(events).toEqual(["deleted 10", "remove proofs/10"]);
  });
});

describe("a file something still points at", () => {
  it("stays when the database kept the row", async () => {
    stillUsed = true;
    await press("actions/DeleteAction", [1]);

    expect(events).toEqual([]);
  });

  it("stays while the row is only marked, or restoring it finds nothing", async () => {
    softDeletes = true;
    await press("actions/DeleteAction", [1]);

    expect(events).toEqual([]);
  });

  it("goes when the marked row is destroyed", async () => {
    softDeletes = true;
    marked.add(1);
    await press("actions/ForceDeleteAction", [1]);

    expect(events).toEqual(["deleted 1", "remove covers/1"]);
  });

  it("stays when a copy of the row carries the same key", async () => {
    // A replicate copies the column, so two rows name one file.
    posts.push({ id: 4, title: "Copy", cover: "covers/1" });
    await press("actions/DeleteAction", [1, 2]);

    expect(events).toEqual(["deleted 1,2", "remove covers/2"]);
  });

  it("stays when that copy is itself marked as deleted", async () => {
    posts.push({ id: 4, title: "Copy", cover: "covers/1" });
    marked.add(4);
    await press("actions/DeleteAction", [1]);

    expect(events).toEqual(["deleted 1"]);
  });
});

describe("a store that does not answer", () => {
  it("does not say the delete failed, because it did not", async () => {
    storeDown = true;

    expect(await press("actions/DeleteAction", [1])).toEqual({
      status: 200,
      processed: 1,
    });
  });
});
