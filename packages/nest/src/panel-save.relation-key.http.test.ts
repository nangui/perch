/**
 * A key a select over a relation sends, which the page chose and the server
 * has to look for.
 *
 * Nobody has to be lying. Somebody deletes the author while the form is open,
 * and the key that was on the list a minute ago is nothing now. The database
 * refuses the write either way; what this holds is that the reader is told
 * which field, rather than that the server broke.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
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
import { Schema, Select, TextInput } from "@perchjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PanelModule } from "./panel.module.js";
import { PanelResource } from "./resource.js";
import type { SaveResponse } from "./save-response.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

const AUTHOR = model({ name: "Author", fields: [key(), scalar("name")] });
const POST = model({
  fields: [
    key(),
    scalar("title"),
    scalar("authorId", { type: "Int", isRequired: false }),
  ],
  relations: [
    {
      name: "author",
      type: "many-to-one",
      targetModel: "Author",
      foreignKeyFields: ["authorId"],
      referencedFields: ["id"],
      isList: false,
    } as unknown as ModelMeta["relations"][number],
  ],
});

const AUTHORS: readonly Row[] = [
  { id: 2, name: "Ada" },
  { id: 7, name: "Grace" },
];
/** Still pointing at somebody no list offers any more. */
const KEPT: Row = { id: 1, title: "Kept", authorId: 5 };

let writes: WriteTree[] = [];
let asked: Query[] = [];

class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: [POST, AUTHOR] };
  }
  meta(name: string): ModelMeta {
    return name === "Author" ? AUTHOR : POST;
  }
  findMany(query: Query): Promise<{ rows: readonly Row[]; total: number }> {
    asked.push(query);
    const wanted = (query.clauses ?? []) as readonly { path: string; value: unknown }[];
    const rows = AUTHORS.filter((row) =>
      wanted.every(({ path, value }) => row[path] === value),
    ).slice(0, query.take);
    return Promise.resolve({ rows, total: rows.length });
  }
  findOne(_model: string, id: Id): Promise<Row | null> {
    return Promise.resolve(id === 1 ? KEPT : null);
  }
  create(_model: string, data: WriteTree): Promise<Row> {
    writes.push(data);
    return Promise.resolve({ id: 9, ...data.set });
  }
  update(_model: string, id: Id, data: WriteTree): Promise<Row> {
    writes.push(data);
    return Promise.resolve({ ...KEPT, id, ...data.set });
  }
  delete(): never {
    throw new Error("not needed here");
  }
  forceDelete(): never {
    throw new Error("not needed here");
  }
  restore(): never {
    throw new Error("not needed here");
  }
  attach(): never {
    throw new Error("not needed here");
  }
  detach(): never {
    throw new Error("not needed here");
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
    return Schema.make([
      TextInput.make("title"),
      // One choice in the window, so the rest have to be looked for.
      Select.make("authorId").relationship("author").optionsLimit(1),
    ]);
  }
}

@PanelResource({ model: "Post", slug: "worded" })
class WordedResource {
  form(): Schema {
    return Schema.make([
      TextInput.make("title"),
      Select.make("authorId")
        .relationship("author")
        .validationMessages({ exists: "That author has left." }),
    ]);
  }
}

let app: INestApplication;
let url: string;

beforeEach(async () => {
  writes = [];
  asked = [];
  const directory = mkdtempSync(join(tmpdir(), "perch-relation-key-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  const moduleRef = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        resources: [PostResource, WordedResource],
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
  url = await app.getUrl();
});

afterEach(async () => {
  await app.close();
});

async function save(
  method: "POST" | "PATCH",
  path: string,
  state: Record<string, unknown>,
): Promise<SaveResponse> {
  const response = await fetch(`${url}/admin/api/${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ state }),
  });
  expect(response.status).toBe(200);
  return (await response.json()) as SaveResponse;
}

const GONE = "This choice no longer exists. Pick another one.";

describe("a key no row answers to", () => {
  it.each([999, -1, 1.5, "abc", true, 1e20])(
    "is a message on its field, and writes nothing: %s",
    async (authorId) => {
      const answer = await save("POST", "posts", { title: "New", authorId });

      expect(answer.errors).toEqual({ authorId: GONE });
      expect(writes).toEqual([]);
    },
  );

  it("is refused on an edit that changes to it", async () => {
    const answer = await save("PATCH", "posts/1", { title: "Kept", authorId: 999 });

    expect(answer.errors).toEqual({ authorId: GONE });
    expect(writes).toEqual([]);
  });

  it("says what the field was told to say", async () => {
    const answer = await save("POST", "worded", { authorId: 999 });

    expect(answer.errors).toEqual({ authorId: "That author has left." });
  });
});

describe("a key a row answers to", () => {
  it("is written from outside the list the page was given", async () => {
    const answer = await save("POST", "posts", { title: "New", authorId: 7 });

    expect(answer.errors).toBeUndefined();
    expect(writes.map((one) => one.set)).toEqual([{ title: "New", authorId: 7 }]);
  });

  it("is written as the row holds it, when it comes as text", async () => {
    await save("POST", "posts", { title: "New", authorId: "7" });

    expect(writes.map((one) => one.set)).toEqual([{ title: "New", authorId: 7 }]);
  });

  it("costs the save no read of its own", async () => {
    await save("POST", "posts", { title: "New", authorId: 7 });

    // The list, and the one row it left out.
    expect(asked).toHaveLength(2);
  });
});

describe("the key the record already holds", () => {
  it("is kept when no list offers it any more", async () => {
    // Its author is in the bin, and the title still has to be fixable.
    const answer = await save("PATCH", "posts/1", { title: "Fixed", authorId: 5 });

    expect(answer.errors).toBeUndefined();
    expect(writes.map((one) => one.set)).toEqual([{ title: "Fixed", authorId: 5 }]);
  });
});

describe("no key at all", () => {
  it.each([null, ""])(
    "is a choice taken back, not a wrong one: %j",
    async (authorId) => {
      const answer = await save("POST", "posts", { title: "New", authorId });

      expect(answer.errors).toBeUndefined();
      expect(writes.map((one) => one.set)).toEqual([{ title: "New", authorId: null }]);
    },
  );
});
