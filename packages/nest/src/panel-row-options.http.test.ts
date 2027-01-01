/**
 * A select over a relation, in the rows of a repeater.
 *
 * The relation is the row's: an order has lines, and the product is the line's.
 * Looked for on the order it is not there, and the form does not open. Where
 * the order has a relation of the same name it is worse, since the list is then
 * full of something else and nothing fails.
 *
 * The other half is what a form of many rows costs. Each row holds a choice of
 * its own, and the ones outside the window are read together.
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
  SchemaNode,
  SchemaPayload,
  WriteTree,
} from "@perchjs/core";
import { Repeater, Schema, Select, TextInput } from "@perchjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PanelModule } from "./panel.module.js";
import { PanelResource } from "./resource.js";
import type { SaveResponse } from "./save-response.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

type Relation = ModelMeta["relations"][number];

const toOne = (name: string, targetModel: string): Relation =>
  ({
    name,
    type: "many-to-one",
    targetModel,
    foreignKeyFields: [`${name}Id`],
    referencedFields: ["id"],
    isList: false,
  }) as unknown as Relation;

const toMany = (name: string, targetModel: string, foreignKey: string): Relation =>
  ({
    name,
    type: "one-to-many",
    targetModel,
    foreignKeyFields: [foreignKey],
    referencedFields: ["id"],
    isList: true,
  }) as unknown as Relation;

const optional = (name: string) => scalar(name, { type: "Int", isRequired: false });

const MODELS: readonly ModelMeta[] = [
  model({
    name: "Order",
    fields: [key(), scalar("label"), optional("itemId")],
    // Called what the line calls its own, and about another table.
    relations: [toOne("item", "Coupon"), toMany("lines", "Line", "orderId")],
  }),
  model({
    name: "Line",
    fields: [key(), optional("itemId"), optional("depotId"), optional("orderId")],
    relations: [
      toOne("item", "Product"),
      toOne("depot", "Depot"),
      toMany("parts", "Part", "lineId"),
    ],
  }),
  model({
    name: "Part",
    fields: [key(), optional("itemId"), optional("lineId")],
    relations: [toOne("item", "Depot")],
  }),
  ...["Coupon", "Product", "Depot"].map((name) =>
    model({ name, fields: [key(), scalar("name")] }),
  ),
];

const TABLES: Readonly<Record<string, readonly Row[]>> = {
  Coupon: [{ id: 1, name: "Ten off" }],
  Product: Array.from({ length: 40 }, (_, at) => ({
    id: at + 1,
    name: `Product ${String(at + 1)}`,
  })),
  Depot: [{ id: 1, name: "North" }],
};

/** One line still holds a product nothing offers any more. */
const ORDER: Row = {
  id: 1,
  label: "First",
  itemId: null,
  lines: [{ id: 11, itemId: 900, depotId: null, orderId: 1, parts: [] }],
};

let writes: WriteTree[] = [];
let asked: Query[] = [];

class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: MODELS };
  }
  meta(name: string): ModelMeta {
    const found = MODELS.find((one) => one.name === name);
    if (found === undefined) throw new Error(name);
    return found;
  }
  findMany(query: Query): Promise<{ rows: readonly Row[]; total: number }> {
    asked.push(query);
    const wanted = (query.clauses ?? []) as readonly {
      path: string;
      operator: string;
      value: unknown;
    }[];
    const rows = (TABLES[query.model] ?? [])
      .filter((row) =>
        wanted.every(({ path, operator, value }) =>
          operator === "in"
            ? (value as readonly unknown[]).includes(row[path])
            : row[path] === value,
        ),
      )
      .slice(0, query.take);
    return Promise.resolve({ rows, total: rows.length });
  }
  findOne(_model: string, id: Id): Promise<Row | null> {
    return Promise.resolve(id === 1 ? ORDER : null);
  }
  create(_model: string, data: WriteTree): Promise<Row> {
    writes.push(data);
    return Promise.resolve({ id: 9, ...data.set });
  }
  update(_model: string, id: Id, data: WriteTree): Promise<Row> {
    writes.push(data);
    return Promise.resolve({ ...ORDER, id, ...data.set });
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

@PanelResource({ model: "Order", slug: "orders" })
class OrderResource {
  form(): Schema {
    return Schema.make([
      TextInput.make("label"),
      Select.make("itemId").relationship("item"),
      Repeater.make("lines").schema([
        Select.make("itemId").relationship("item").optionsLimit(2),
        Select.make("depotId").relationship("depot"),
        Repeater.make("parts").schema([Select.make("itemId").relationship("item")]),
      ]),
    ]);
  }
}

let app: INestApplication;
let url: string;

beforeEach(async () => {
  writes = [];
  asked = [];
  const directory = mkdtempSync(join(tmpdir(), "perch-row-options-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  const moduleRef = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        resources: [OrderResource],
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

async function send<T>(method: string, path: string, body: unknown): Promise<T> {
  const response = await fetch(`${url}/admin/api/orders${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(200);
  return (await response.json()) as T;
}

/** What each select of the form offers, by where its value lives. */
async function offered(
  state: Record<string, unknown>,
): Promise<Record<string, readonly string[]>> {
  const answer = await send<SchemaPayload>("POST", "/state", {
    state,
    operation: "create",
    dirtyPath: "label",
  });
  const found: Record<string, readonly string[]> = {};
  const visit = (node: SchemaNode): void => {
    const { path, options, children } = node as unknown as {
      path?: string;
      options?: readonly { label: string }[];
      children?: readonly SchemaNode[];
    };
    if (path !== undefined && options !== undefined) {
      found[path] = options.map((one) => one.label);
    }
    for (const child of children ?? []) visit(child);
  };
  visit((answer as unknown as { schema: SchemaNode }).schema);
  return found;
}

describe("what a row's select offers", () => {
  it("is the row's own relation, whatever the record calls its own", async () => {
    const lists = await offered({
      lines: ["a"],
      "lines.a.parts": ["b"],
    });

    expect(lists).toEqual({
      itemId: ["Ten off"],
      "lines.a.itemId": ["Product 1", "Product 2"],
      "lines.a.depotId": ["North"],
      "lines.a.parts.b.itemId": ["North"],
    });
  });

  it("holds what that row chose, and not what the others did", async () => {
    const lists = await offered({
      lines: ["a", "b", "c"],
      "lines.a.itemId": 30,
      "lines.b.itemId": 31,
      "lines.c.itemId": 1,
    });

    expect(lists["lines.a.itemId"]).toEqual(["Product 30", "Product 1", "Product 2"]);
    expect(lists["lines.b.itemId"]).toEqual(["Product 31", "Product 1", "Product 2"]);
    expect(lists["lines.c.itemId"]).toEqual(["Product 1", "Product 2"]);
  });

  it("is read once for all the rows, however many there are", async () => {
    const rows = Array.from({ length: 30 }, (_, at) => `r${String(at)}`);
    const state = {
      lines: rows,
      ...Object.fromEntries(rows.map((row, at) => [`lines.${row}.itemId`, at + 5])),
    };
    await send("POST", "", { state: { label: "Big", ...state } });

    expect(writes).toHaveLength(1);
    // The window, and the rows it left out.
    expect(asked.filter((query) => query.model === "Product")).toHaveLength(2);
  });
});

describe("what a row's select writes", () => {
  it("is refused on that row when nothing answers to it", async () => {
    const answer = await send<SaveResponse>("POST", "", {
      state: {
        label: "New",
        lines: ["a", "b"],
        "lines.a.itemId": 3,
        "lines.b.itemId": 999,
      },
    });

    expect(answer.errors).toEqual({
      "lines.b.itemId": "This choice no longer exists. Pick another one.",
    });
    expect(writes).toEqual([]);
  });

  it("is kept on a row that already held it", async () => {
    const answer = await send<SaveResponse>("PATCH", "/1", {
      state: { label: "Fixed", lines: ["11"], "lines.11.itemId": 900 },
      opened: { rows: { lines: ["11"] }, marks: {} },
    });

    expect(answer.errors).toBeUndefined();
    expect(writes).toHaveLength(1);
  });
});
