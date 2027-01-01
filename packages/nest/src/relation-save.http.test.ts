/**
 * Writing one of a parent's children, over HTTP.
 *
 * Two things a request never gets to decide. Which parent the child belongs to
 * — the column comes from the address and is written last, over whatever the
 * form produced — and, on an edit, which child it is: a key is a number anybody
 * can type, so the row is read and checked against the parent first.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { INestApplication } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type {
  DataAdapter,
  IncomingFile,
  StagedFile,
  StorageAdapter,
  Field,
  Id,
  Ir,
  ModelMeta,
  Row,
  Schema as SchemaTree,
  WriteTree,
} from "@perchjs/core";
import {
  FileUpload,
  Repeater,
  Schema,
  StillUsedError,
  TextColumn,
  TextInput,
} from "@perchjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Authorization } from "./authorization.js";
import type { PanelAssets } from "./panel-assets.js";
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

const POSTS: Row[] = [
  { id: 1, title: "First" },
  { id: 2, title: "Second" },
];

/** Rewritten per test, so one write cannot be read by the next. */
let comments: Row[] = [];
let policy: Authorization | undefined;
let managerPolicy: Authorization | undefined;
/** `null` is a manager that declares no form, which neither creates nor edits. */
let fields: readonly Field[] | null = null;
let next = 100;
let staged: IncomingFile[] = [];

@Injectable()
class MemoryDisk implements StorageAdapter {
  stage(file: IncomingFile): Promise<StagedFile> {
    staged.push(file);
    return Promise.resolve({
      key: `staging/${String(staged.length)}`,
      name: file.name,
      size: file.bytes.byteLength,
      type: file.type,
    });
  }
  commit(key: string, directory: string): Promise<string> {
    return Promise.resolve(`${directory}/${key}`);
  }
  remove(): Promise<void> {
    return Promise.resolve();
  }
  url(key: string): string {
    return `/files/${key}`;
  }
  sweepStaged(): Promise<number> {
    return Promise.resolve(0);
  }
}

@Injectable()
class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: [POST, COMMENT] };
  }
  meta(name: string): ModelMeta {
    return name === "Comment" ? COMMENT : POST;
  }
  findMany(): Promise<{ rows: readonly Row[]; total: number }> {
    throw new Error("not needed here");
  }
  findOne(name: string, id: Id): Promise<Row | null> {
    const rows = name === "Comment" ? comments : POSTS;
    return Promise.resolve(rows.find((row) => row["id"] === id) ?? null);
  }
  create(name: string, data: WriteTree): Promise<Row> {
    if (name !== "Comment") throw new Error("only children are written here");
    next += 1;
    const row: Row = { id: next, ...data.set };
    comments.push(row);
    return Promise.resolve(row);
  }
  update(name: string, id: Id, data: WriteTree): Promise<Row> {
    if (data.relations?.["replies"]?.delete !== undefined) {
      return Promise.reject(new StillUsedError());
    }
    const at = comments.findIndex((row) => row["id"] === id);
    if (at === -1 || name !== "Comment") throw new Error("no such row");
    const row: Row = { ...comments[at], ...data.set };
    comments[at] = row;
    return Promise.resolve(row);
  }
  delete(): Promise<number> {
    throw new Error("not needed here");
  }
  forceDelete(): Promise<number> {
    throw new Error("not needed here");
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
  // Required by the port; nothing here asks a double to aggregate.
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
  get can(): Authorization {
    return policy ?? {};
  }
  form(): SchemaTree {
    return Schema.make([TextInput.make("title")]);
  }
  relations(): readonly RelationManager[] {
    let manager = RelationManager.make("comments")
      .label("Comments")
      .table((table) => table.columns([TextColumn.make("body")]));
    if (fields !== null) {
      const declared = fields;
      manager = manager.form((schema) => schema.schema(declared));
    }
    return [managerPolicy === undefined ? manager : manager.authorize(managerPolicy)];
  }
}

function assets(): PanelAssets {
  const directory = mkdtempSync(join(tmpdir(), "perch-child-write-"));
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
  comments = [
    { id: 10, body: "On the first", postId: 1 },
    { id: 12, body: "On the second", postId: 2 },
  ];
  policy = undefined;
  managerPolicy = undefined;
  fields = [TextInput.make("body").required()];
  staged = [];

  const moduleRef = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        resources: [PostResource],
        dataAdapter: MemoryAdapter,
        disks: { default: new MemoryDisk() },
        assets: assets(),
      }),
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  url = await app.getUrl();
});

afterEach(async () => {
  await app.close();
});

const write = async (
  at: string,
  state: Record<string, unknown>,
  method = "POST",
): Promise<{ status: number; body: Record<string, unknown> }> => {
  // A save carries `{ state }`; the form and state routes carry their own
  // envelope. Told apart by the address, which is what decides the shape.
  const envelope = at.endsWith("/form") || at.endsWith("/state") ? state : { state };
  const response = await fetch(`${url}${at}`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(envelope),
  });
  return {
    status: response.status,
    body: (await response.json()) as Record<string, unknown>,
  };
};

describe("creating a child", () => {
  it("writes it under the parent in the address", async () => {
    const { status } = await write("/admin/api/posts/1/relations/comments", {
      body: "Fresh",
    });

    expect(status).toBe(200);
    expect(comments.at(-1)).toMatchObject({ body: "Fresh", postId: 1 });
  });

  it("fills the parent column even when the form declared it", async () => {
    // The column the address decided, written over whatever came out of the
    // form. A field that could reassign a child to another parent is one that
    // would.
    fields = [TextInput.make("body").required(), TextInput.make("postId")];

    await write("/admin/api/posts/1/relations/comments", {
      body: "Fresh",
      postId: "2",
    });

    expect(comments.at(-1)).toMatchObject({ postId: 1 });
  });

  it("answers with the key and nothing else", async () => {
    const { body } = await write("/admin/api/posts/1/relations/comments", {
      body: "Fresh",
    });

    expect(Object.keys(body["record"] as Row)).toEqual(["id"]);
  });

  it("touches nothing when the form has errors", async () => {
    const before = comments.length;
    const { body } = await write("/admin/api/posts/1/relations/comments", {
      body: "",
    });

    expect(Object.keys(body["errors"] as object)).toEqual(["body"]);
    expect(comments).toHaveLength(before);
  });
});

describe("editing a child", () => {
  it("edits the one the address names", async () => {
    const { status } = await write(
      "/admin/api/posts/1/relations/comments/10",
      { body: "Reworded" },
      "PATCH",
    );

    expect(status).toBe(200);
    expect(comments.find((row) => row["id"] === 10)).toMatchObject({
      body: "Reworded",
      postId: 1,
    });
  });

  it("says on a repeater that others still use the row it removed", async () => {
    fields = [Repeater.make("replies").schema([TextInput.make("text")])];
    comments = [{ id: 10, body: "x", postId: 1, replies: [{ id: 5, text: "y" }] }];
    const response = await fetch(`${url}/admin/api/posts/1/relations/comments/10`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        state: { replies: [] },
        opened: { rows: { replies: ["5"] } },
      }),
    });

    expect(response.status).toBe(200);
    expect(((await response.json()) as { errors: unknown }).errors).toEqual({
      replies:
        "Not saved: other records still use a row you removed. Reload the page to see it again.",
    });
  });

  it("refuses one that belongs to another parent", async () => {
    // Comment 12 is post 2's. Reaching it from post 1 is a matter of typing.
    const { status } = await write(
      "/admin/api/posts/1/relations/comments/12",
      { body: "Stolen" },
      "PATCH",
    );

    expect(status).toBe(404);
    expect(comments.find((row) => row["id"] === 12)).toMatchObject({
      body: "On the second",
    });
  });

  it("refuses one that is not there at all", async () => {
    const { status } = await write(
      "/admin/api/posts/1/relations/comments/404",
      { body: "Nowhere" },
      "PATCH",
    );

    expect(status).toBe(404);
  });
});

describe("a child that moved while its form was open", () => {
  const at = "/admin/api/posts/1/relations/comments";
  const patch = async (body: unknown): Promise<Record<string, unknown>> => {
    const response = await fetch(`${url}${at}/10`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    expect(response.status).toBe(200);
    return (await response.json()) as Record<string, unknown>;
  };

  it("refuses the save once, then writes what was typed", async () => {
    const { body: form } = await write(`${at}/form`, { childId: "10" });
    comments[0] = { ...comments[0], body: "Theirs" };

    const state = { body: "Mine" };
    const refused = await patch({ state, opened: form["opened"] });
    expect(refused["moved"]).toEqual(["body"]);
    expect(comments[0]).toMatchObject({ body: "Theirs" });

    const { opened } = refused["payload"] as { opened: unknown };
    const written = await patch({ state, opened });
    expect(written).not.toHaveProperty("errors");
    expect(comments[0]).toMatchObject({ body: "Mine" });

    // And the marks that came back with it are good for one more.
    await patch({ state: { body: "Mine, again" }, opened: written["opened"] });
    expect(comments[0]).toMatchObject({ body: "Mine, again" });
  });
});

describe("who may write one", () => {
  it("is refused when the parent may not be seen", async () => {
    // Seeing the parent is what reaching a manager costs. What may then be
    // done there is the manager's own policy to say, which is why the resource
    // is asked `view` here and not `update`.
    policy = { view: () => false };

    expect(
      (await write("/admin/api/posts/1/relations/comments", { body: "Fresh" })).status,
    ).toBe(404);
    expect(comments).toHaveLength(2);
  });

  it("is not held to the parent's own edit policy", async () => {
    // A reader who may not edit the post itself may still be the one who
    // moderates its comments. Borrowing the parent's rule would decide that
    // somewhere its author never looked.
    policy = { view: () => true, update: () => false };

    expect(
      (await write("/admin/api/posts/1/relations/comments", { body: "Fresh" })).status,
    ).toBe(200);
  });

  it("is refused by the manager's own policy, with the parent allowed", async () => {
    policy = { update: () => true };
    managerPolicy = { update: () => false };

    expect(
      (
        await write(
          "/admin/api/posts/1/relations/comments/10",
          { body: "Reworded" },
          "PATCH",
        )
      ).status,
    ).toBe(404);
  });

  it("asks the manager for permission to add, not permission to change", async () => {
    // Adding a child and changing one are separate permissions. A manager
    // declaring `create` means it, and asking `update` instead would let a
    // reader allowed only to edit add rows.
    managerPolicy = { create: () => false, update: () => true };

    expect(
      (await write("/admin/api/posts/1/relations/comments", { body: "Fresh" })).status,
    ).toBe(404);
    expect(comments).toHaveLength(2);
  });

  it("does not hold an edit to the permission to add", async () => {
    managerPolicy = { create: () => false, update: () => true };

    expect(
      (
        await write(
          "/admin/api/posts/1/relations/comments/10",
          { body: "Reworded" },
          "PATCH",
        )
      ).status,
    ).toBe(200);
  });

  it("is refused where the manager declares no form", async () => {
    fields = null;

    expect(
      (await write("/admin/api/posts/1/relations/comments", { body: "Fresh" })).status,
    ).toBe(404);
  });

  it("is refused for a parent that is not there", async () => {
    expect(
      (await write("/admin/api/posts/404/relations/comments", { body: "Fresh" }))
        .status,
    ).toBe(404);
  });

  it("is refused for a relation nobody manages", async () => {
    expect(
      (await write("/admin/api/posts/1/relations/nothing", { body: "Fresh" })).status,
    ).toBe(404);
  });
});

describe("the form a tab opens", () => {
  const FORM = "/admin/api/posts/1/relations/comments/form";

  it("is the manager's own, resolved against the reader", async () => {
    const { status, body } = await write(FORM, {});

    expect(status).toBe(200);
    expect(JSON.stringify(body)).toContain('"path":"body"');
  });

  it("comes back empty for a new child", async () => {
    const { body } = await write(FORM, {});

    expect(JSON.stringify(body)).not.toContain("On the first");
  });

  it("fills a field the reader cannot type into, which is the point of one", async () => {
    // Measured before this: the row went through admission — the boundary
    // client state crosses — which drops what a read-only field carries. The
    // form opened empty, and required, with nothing the reader could do.
    fields = [TextInput.make("body").required().readOnly()];

    const { body } = await write(FORM, { childId: 10 });

    expect(JSON.stringify(body)).toContain("On the first");
    expect(body["errors"]).toEqual({});
  });

  it("is filled from the row when one is named", async () => {
    const { body } = await write(FORM, { childId: 10 });

    expect(JSON.stringify(body)).toContain("On the first");
  });

  it("refuses a row belonging to another parent", async () => {
    // Reading somebody else's child through this is the refusal writing one is.
    expect((await write(FORM, { childId: 12 })).status).toBe(404);
  });

  it("refuses where the manager declares no form", async () => {
    fields = null;

    expect((await write(FORM, {})).status).toBe(404);
  });

  it("is refused when the parent may not be seen", async () => {
    policy = { view: () => false };

    expect((await write(FORM, {})).status).toBe(404);
  });
});

describe("the round trips that form takes", () => {
  const STATE = "/admin/api/posts/1/relations/comments/state";

  it("resolves the manager's form when no action is named", async () => {
    fields = [
      TextInput.make("body").required(),
      // Only there once `body` is, so this proves the cycle reached it.
      TextInput.make("author").visible(({ get }) => Boolean(get("body"))),
    ];

    const filled = await write(STATE, {
      state: { body: "Something" },
      dirtyPath: "body",
      operation: "create",
    });
    const empty = await write(STATE, {
      state: {},
      dirtyPath: "body",
      operation: "create",
    });

    expect(JSON.stringify(filled.body)).toContain('"path":"author"');
    expect(JSON.stringify(empty.body)).not.toContain('"path":"author"');
  });

  it("resolves it against the row on an edit", async () => {
    const { status } = await write(STATE, {
      state: {},
      dirtyPath: "body",
      operation: "edit",
      id: 10,
    });

    expect(status).toBe(200);
  });

  it("shows what the row holds of a field that has just appeared", async () => {
    fields = [
      TextInput.make("loud"),
      TextInput.make("body").visible(({ get }) => get("loud") === "yes"),
    ];

    const { body } = await write(STATE, {
      state: { loud: "yes" },
      dirtyPath: "loud",
      operation: "edit",
      id: 10,
    });

    expect(body).toMatchObject({
      state: { loud: "yes", body: "On the first" },
      opened: { marks: { body: expect.any(String) as string } },
    });
  });

  it("refuses a row belonging to another parent", async () => {
    expect(
      (
        await write(STATE, {
          state: {},
          dirtyPath: "body",
          operation: "edit",
          id: 12,
        })
      ).status,
    ).toBe(404);
  });

  it("asks the manager for permission to add when that is what it is", async () => {
    managerPolicy = { create: () => false, update: () => true };

    expect(
      (await write(STATE, { state: {}, dirtyPath: "body", operation: "create" }))
        .status,
    ).toBe(404);
  });
});

describe("a file for a field the manager declares", () => {
  const upload = async (
    at: string,
    fields: Record<string, string>,
  ): Promise<number> => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    form.set("file", new File(["a"], "a.png", { type: "image/png" }));
    // The header the renderer sets on the one request it cannot send as JSON.
    const response = await fetch(`${url}${at}`, {
      method: "POST",
      headers: { "x-perch-panel": "1" },
      body: form,
    });
    return response.status;
  };

  it("is staged, because the resource's route would not find the path", async () => {
    fields = [FileUpload.make("body")];

    const status = await upload("/admin/api/posts/1/relations/comments/upload", {
      path: "body",
      state: "{}",
    });

    expect(status).toBe(200);
    expect(staged).toHaveLength(1);
  });

  it("is taken where the row is what shows the field", async () => {
    // `body` is locked, so the browser's word for it is not taken.
    fields = [
      TextInput.make("body").disabled(),
      FileUpload.make("file").visible(({ get }) => get("body") === "On the first"),
    ];

    const status = await upload("/admin/api/posts/1/relations/comments/upload", {
      path: "file",
      state: JSON.stringify({ body: "forged" }),
      id: "10",
    });

    expect(status).toBe(200);
  });

  it("is refused for a child belonging to another parent", async () => {
    fields = [FileUpload.make("body")];

    const status = await upload("/admin/api/posts/1/relations/comments/upload", {
      path: "body",
      state: "{}",
      id: "12",
    });

    expect(status).toBe(404);
    expect(staged).toHaveLength(0);
  });

  it("is refused for a path the manager's form does not declare", async () => {
    fields = [TextInput.make("body")];

    const status = await upload("/admin/api/posts/1/relations/comments/upload", {
      path: "body",
      state: "{}",
    });

    expect(status).toBe(404);
    expect(staged).toHaveLength(0);
  });

  it("is refused where the manager may not be added to", async () => {
    fields = [FileUpload.make("body")];
    managerPolicy = { create: () => false };

    expect(
      await upload("/admin/api/posts/1/relations/comments/upload", {
        path: "body",
        state: "{}",
      }),
    ).toBe(404);
  });
});
