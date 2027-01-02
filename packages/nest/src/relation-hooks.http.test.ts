/**
 * A row written from a tab or by a copy, and the resource that stands for it.
 *
 * An application that writes its comments through a service says so on the
 * resource for comments. A tab under a post is another door onto the same
 * table, and the one somebody forgets.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication, Type } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type {
  DataAdapter,
  Id,
  Ir,
  ModelMeta,
  Query,
  Row,
  WriteTree,
} from "@perchjs/core";
import { ReplicateAction, Schema, Table, TextColumn, TextInput } from "@perchjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PanelModule } from "./panel.module.js";
import { RelationManager } from "./relation-manager.js";
import { PanelResource } from "./resource.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

const COMMENT: ModelMeta = model({
  name: "Comment",
  dbName: "Comment",
  fields: [key(), scalar("body"), scalar("postId", { type: "Int" })],
  labelField: "body",
  relations: [
    {
      name: "post",
      type: "one",
      targetModel: "Post",
      relationName: "CommentToPost",
      foreignKeyFields: ["postId"],
      referencedFields: ["id"],
      isRequired: true,
      isList: false,
    },
  ],
});

const POST: ModelMeta = model({
  fields: [key(), scalar("title")],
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

/** What the adapter wrote, and what the hooks were told, in order. */
let written: unknown[] = [];
let told: unknown[] = [];
/** How many transactions the panel opened. */
let opened = 0;
const stored = (): Row => ({ id: 10, body: "stored", postId: 1 });
const unused = (): never => {
  throw new Error("not needed here");
};

@Injectable()
class MemoryAdapter implements DataAdapter {
  ir = (): Ir => ({ models: [POST, COMMENT] });
  meta = (name: string): ModelMeta => (name === "Comment" ? COMMENT : POST);
  findMany = (query: Query): Promise<{ rows: readonly Row[]; total: number }> => {
    const keys = query.clauses?.[0]?.value as readonly Id[];
    const rows = keys.map((id) => ({ ...stored(), id }));
    return Promise.resolve({ rows, total: rows.length });
  };
  findOne = (name: string): Promise<Row | null> =>
    Promise.resolve(name === "Comment" ? stored() : { id: 1, title: "First" });
  create = (_: string, data: WriteTree): Promise<Row> => {
    written.push(data.set);
    return Promise.resolve({ id: 11, ...data.set });
  };
  update = (_: string, id: Id, data: WriteTree): Promise<Row> => {
    written.push(data.set);
    return Promise.resolve({ ...stored(), id, ...data.set });
  };
  delete = unused;
  forceDelete = unused;
  restore = unused;
  attach = unused;
  detach = unused;
  aggregate = unused;
  groupBy = unused;
  transaction = async <T>(fn: (tx: DataAdapter) => Promise<T>): Promise<T> => {
    opened += 1;
    return await fn(this);
  };
}

const comments = (): RelationManager =>
  RelationManager.make("comments")
    .table((table) => table.columns([TextColumn.make("body")]))
    .form((schema) => schema.schema([TextInput.make("body").required()]));
let manager = comments;

@PanelResource({ model: "Post", slug: "posts" })
class PostResource {
  form = (): Schema => Schema.make([TextInput.make("title")]);
  relations = (): readonly RelationManager[] => [manager()];
  // The parent's own, which a comment is none of the business of.
  beforeSave = (): void => void told.push("the post");
  beforeCreate = (): void => void told.push("the post");
}

const form = (): Schema => Schema.make([TextInput.make("body")]);
const table = (): Table =>
  Table.make()
    .columns([TextColumn.make("body")])
    .actions([ReplicateAction.make()]);

/** Writes through a service. */
@PanelResource({ model: "Comment", slug: "served" })
class ServedResource {
  form = form;
  table = table;
  handleRecordCreation = (data: WriteTree): Row => {
    told.push({ create: data.set });
    return { id: 50, ...data.set };
  };
  handleRecordUpdate = (record: Row, data: WriteTree): Row => {
    told.push({ update: record["id"], with: data.set });
    return { ...record, ...data.set };
  };
}

/** Shapes what is written and what is shown, and leaves the writing alone. */
@PanelResource({ model: "Comment", slug: "shaped" })
class ShapedResource {
  form = form;
  table = table;
  mutateFormDataBeforeCreate = (data: Record<string, unknown>) => ({
    ...data,
    body: `new ${String(data["body"])}`,
    // Somebody else's post, which a hook may not hand a comment to.
    postId: 2,
  });
  mutateFormDataBeforeSave = (data: Record<string, unknown>) => ({
    ...data,
    body: `kept ${String(data["body"])}`,
  });
  mutateFormDataBeforeFill = (data: Record<string, unknown>) => ({
    ...data,
    body: `shown ${String(data["body"])}`,
  });
}

/** Only listens. */
@PanelResource({ model: "Comment", slug: "archive" })
class ListeningResource {
  form = form;
  table = table;
  beforeCreate = (): void => void told.push("beforeCreate");
  afterCreate = (record: Row): void =>
    void told.push(`afterCreate ${String(record["id"])}`);
  beforeSave = (): void => void told.push("beforeSave");
  afterSave = (record: Row): void =>
    void told.push(`afterSave ${String(record["id"])}`);
}

@PanelResource({ model: "Comment", slug: "strict" })
class RefusingResource {
  form = form;
  table = table;
  beforeCreate = (): void => {
    throw new Error("not today");
  };
}

let app: INestApplication | undefined;

beforeEach(() => {
  written = [];
  told = [];
  opened = 0;
  manager = comments;
});

afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function serve(...resources: Type[]): Promise<string> {
  const directory = mkdtempSync(join(tmpdir(), "perch-child-hooks-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  const moduleRef = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        resources: [PostResource, ...(resources as [])],
        dataAdapter: MemoryAdapter,
        assets: {
          directory,
          entries: {
            "panel.js": "panel-a1b2c3d4.js",
            "panel.css": "panel-e5f6a7b8.css",
          },
          chunks: [],
        },
      }),
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  return `${await app.getUrl()}/admin/api/posts/1/relations/comments`;
}

const send = async (
  at: string,
  method: string,
  body: unknown,
): Promise<{ status: number; body: Record<string, unknown> }> => {
  const response = await fetch(at, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return {
    status: response.status,
    body: (await response.json()) as Record<string, unknown>,
  };
};
const add = (at: string, body = "Hello") => send(at, "POST", { state: { body } });
const edit = (at: string, body = "Hello") =>
  send(`${at}/10`, "PATCH", { state: { body } });

describe("a resource that writes its own rows, and a tab that holds some", () => {
  it("is asked instead of the adapter when one is added, and told whose it is", async () => {
    const at = await serve(ServedResource);

    expect((await add(at)).body["record"]).toEqual({ id: 50 });
    expect(told).toEqual([{ create: { body: "Hello", postId: 1 } }]);
    expect(written).toEqual([]);
  });

  it("is asked when one is edited", async () => {
    const at = await serve(ServedResource);

    expect((await edit(at)).status).toBe(200);
    expect(told).toEqual([{ update: 10, with: { body: "Hello", postId: 1 } }]);
    expect(written).toEqual([]);
  });

  it("is asked for nothing where the form is refused", async () => {
    const at = await serve(ServedResource);

    expect((await add(at, "")).body["errors"]).toBeDefined();
    expect(told).toEqual([]);
  });
});

describe("a resource that shapes its rows", () => {
  it("shapes the ones a tab writes, and cannot move them to another parent", async () => {
    const at = await serve(ShapedResource);
    await add(at);
    await edit(at);

    expect(written).toEqual([
      { body: "new Hello", postId: 1 },
      { body: "kept Hello", postId: 1 },
    ]);
  });

  it("shapes what the form opens on, and what it compares a save with", async () => {
    const at = await serve(ShapedResource);

    const opened = (await send(`${at}/form`, "POST", { childId: 10 })).body as {
      state: Record<string, unknown>;
      opened?: unknown;
    };
    expect(opened.state).toEqual({ body: "shown stored" });

    // Judged against the raw row, this save would be refused as a value
    // somebody else had changed.
    const saved = await send(`${at}/10`, "PATCH", {
      state: { body: "typed" },
      opened: opened.opened,
    });
    expect(saved.body["errors"]).toBeUndefined();
    expect(written).toEqual([{ body: "kept typed", postId: 1 }]);
  });

  it("shapes a field that appears while the form is open", async () => {
    manager = () =>
      comments().form(() =>
        Schema.make([
          TextInput.make("loud").dehydrated(false),
          TextInput.make("body").visible(({ get }) => get("loud") === "yes"),
        ]),
      );
    const at = await serve(ShapedResource);

    const { body } = await send(`${at}/state`, "POST", {
      state: { loud: "yes" },
      dirtyPath: "loud",
      operation: "edit",
      id: 10,
    });
    expect(body["state"]).toEqual({ loud: "yes", body: "shown stored" });
  });
});

describe("the resources that only want to know", () => {
  it("are all told, whichever one writes", async () => {
    const at = await serve(ServedResource, ListeningResource);
    await add(at);
    await edit(at);

    expect(told).toEqual([
      "beforeCreate",
      { create: { body: "Hello", postId: 1 } },
      "afterCreate 50",
      "beforeSave",
      { update: 10, with: { body: "Hello", postId: 1 } },
      "afterSave 10",
    ]);
  });

  it("stop the write by raising", async () => {
    const at = await serve(ServedResource, RefusingResource);

    expect((await add(at)).status).toBe(500);
    expect(told).toEqual([]);
  });
});

describe("which of two resources writes", () => {
  it("is not guessed at: the application does not start", async () => {
    await expect(serve(ServedResource, ShapedResource)).rejects.toThrow(
      /Resource "posts".*`comments` .*`served` and `shaped`.*writtenBy/s,
    );
  });

  it("is not a question where the tab has no form", async () => {
    manager = () => RelationManager.make("comments");

    await expect(serve(ServedResource, ShapedResource)).resolves.toBeDefined();
  });

  it("is the one the tab names", async () => {
    manager = () => comments().writtenBy(ShapedResource);
    await add(await serve(ServedResource, ShapedResource));

    expect(told).toEqual([]);
    expect(written).toEqual([{ body: "new Hello", postId: 1 }]);
  });

  it("is refused where the one named is for other rows", async () => {
    manager = () => comments().writtenBy(PostResource);

    await expect(serve(ServedResource)).rejects.toThrow(/`comments` .*PostResource/s);
  });
});

it("writes as it always has where no resource stands for the rows", async () => {
  const at = await serve();
  await add(at);
  await edit(at);

  expect(told).toEqual([]);
  expect(written).toEqual([
    { body: "Hello", postId: 1 },
    { body: "Hello", postId: 1 },
  ]);
});

describe("a copy", () => {
  const copying = (): RelationManager =>
    RelationManager.make("comments").table((one) =>
      one.columns([TextColumn.make("body")]).actions([ReplicateAction.make()]),
    );
  const copy = (at: string, ids: readonly number[] = [10]) =>
    send(`${at}/actions/ReplicateAction`, "POST", { ids });
  /** The list of a resource, from the address of the tab. */
  const list = (at: string, slug: string): string =>
    at.replace("posts/1/relations/comments", slug);

  it("is made by the resource that writes its own rows", async () => {
    const at = await serve(ServedResource);

    expect((await copy(list(at, "served"))).body["processed"]).toBe(1);
    expect(told).toEqual([{ create: { body: "stored", postId: 1 } }]);
    expect(written).toEqual([]);
    // What the service writes is not the panel's to roll back, and a
    // transaction held open around it would be one nothing is written in.
    expect(opened).toBe(0);
  });

  it("is announced like any row added", async () => {
    const at = await serve(ListeningResource);
    await copy(list(at, "archive"), [10, 12]);

    // Said once both are in, since the second failing would undo the first.
    expect(told).toEqual([
      "beforeCreate",
      "beforeCreate",
      "afterCreate 11",
      "afterCreate 11",
    ]);
    expect(written).toHaveLength(2);
    expect(opened).toBe(1);
  });

  it("is not shaped as something typed, which a stored hash is not", async () => {
    const at = await serve(ShapedResource);
    await copy(list(at, "shaped"));

    expect(written).toEqual([{ body: "stored", postId: 1 }]);
  });

  it("is stopped by a hook that raises", async () => {
    const at = await serve(RefusingResource);

    expect((await copy(list(at, "strict"))).status).toBe(500);
    expect(written).toEqual([]);
  });

  it("goes through the resource for its model in a tab too", async () => {
    manager = copying;
    await copy(await serve(ServedResource, ListeningResource));

    expect(told).toEqual([
      "beforeCreate",
      { create: { body: "stored", postId: 1 } },
      "afterCreate 50",
    ]);
  });

  it("asks a tab without a form which of two resources makes it", async () => {
    manager = copying;
    await expect(serve(ServedResource, ShapedResource)).rejects.toThrow(/writtenBy/);

    manager = () => copying().writtenBy(ServedResource);
    await copy(await serve(ServedResource, ShapedResource));
    expect(told).toHaveLength(1);
  });
});
