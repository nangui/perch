/**
 * Narrowing a list to the rows of one other row.
 *
 * What is held: that a list pays nothing for choices nobody opened, that a link
 * narrows whether or not its row is still there, and that the choices are given
 * to whoever may read the list and to nobody else.
 */
import type { CanActivate, ExecutionContext, INestApplication } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type {
  DataAdapter,
  FilterNode,
  Id,
  Ir,
  ModelMeta,
  Page,
  Query,
  Row,
} from "@perchjs/core";
import {
  ExportAction,
  Schema,
  SelectFilter,
  Table,
  TextColumn,
  TextInput,
} from "@perchjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Authorization } from "./authorization.js";
import { PanelModule } from "./panel.module.js";
import { RelationManager } from "./relation-manager.js";
import { PanelResource } from "./resource.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

const to = (
  name: string,
  targetModel: string,
  columns: readonly string[],
  referenced: readonly string[] = ["id"],
): ModelMeta["relations"][number] => ({
  name,
  type: "one",
  targetModel,
  relationName: `${name}To${targetModel}`,
  foreignKeyFields: columns,
  referencedFields: columns.length === 0 ? [] : referenced,
  isRequired: false,
  isList: false,
});

const CUSTOMER: ModelMeta = model({
  name: "Customer",
  fields: [key(), scalar("name"), scalar("since", { type: "DateTime" })],
  labelField: "name",
});
const ORDER: ModelMeta = model({
  name: "Order",
  fields: [
    key(),
    scalar("reference"),
    scalar("customerId", { type: "Int" }),
    scalar("shopId", { type: "Int" }),
    scalar("shopCode"),
  ],
  labelField: "reference",
  relations: [
    to("customer", "Customer", ["customerId"]),
    to("shop", "Customer", ["shopId", "shopCode"], ["id", "name"]),
    // The other half of a pair: the column is on the other table.
    to("invoice", "Customer", []),
    {
      ...to("items", "Order", []),
      type: "many",
      isList: true,
      relationName: "items",
    },
    { ...to("parent", "Order", ["shopId"]), relationName: "items" },
  ],
});

const CUSTOMERS: Row[] = Array.from({ length: 60 }, (_, at) => ({
  id: at + 1,
  name: `Customer ${String(at + 1).padStart(2, "0")}`,
}));
const ORDERS: Row[] = [
  { id: 1, reference: "A", customerId: 1, shopId: 9 },
  { id: 2, reference: "B", customerId: 60, shopId: 9 },
  // Whose customer has gone.
  { id: 3, reference: "C", customerId: 99, shopId: 9 },
];

let asked: Query[] = [];
const never = (): never => {
  throw new Error("not needed here");
};

@Injectable()
class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: [CUSTOMER, ORDER] };
  }
  meta(name: string): ModelMeta {
    return name === "Order" ? ORDER : CUSTOMER;
  }
  async findMany(query: Query): Promise<Page> {
    asked.push(query);
    const found = (query.model === "Order" ? ORDERS : CUSTOMERS).filter(
      (row) =>
        // Strictly, as a typed client compares: text finds no number.
        (query.clauses ?? []).every(({ path, value }) => row[path] === value) &&
        (query.search === undefined ||
          query.search.paths.some((path) =>
            String(row[path]).includes(query.search?.term ?? ""),
          )),
    );
    const from = query.skip ?? 0;
    const rows = found.slice(from, from + (query.take ?? 25));
    return await Promise.resolve({ rows, total: found.length });
  }
  async findOne(name: string, id: Id): Promise<Row | null> {
    const rows = name === "Order" ? ORDERS : CUSTOMERS;
    return await Promise.resolve(rows.find((row) => row["id"] === id) ?? null);
  }
  create = never;
  update = never;
  delete = never;
  forceDelete = never;
  restore = never;
  attach = never;
  detach = never;
  aggregate = never;
  groupBy = never;
  transaction = never;
}

@Injectable()
class HeaderGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: { id: string };
    }>();
    request.user = { id: request.headers["x-user"] ?? "nobody" };
    return true;
  }
}

const customer = SelectFilter.make("customerId").relationship("customer", "name");

const table = (): Table =>
  Table.make()
    .columns([TextColumn.make("reference")])
    .filters([
      customer.searchable(),
      SelectFilter.make("client").path("customerId").relationship("customer", "name"),
      SelectFilter.make("reference").options({ A: "The first" }),
    ])
    .headerActions([ExportAction.make()]);

let policy: Authorization = {};

@PanelResource({ model: "Order", slug: "orders" })
class OrdersResource {
  get can(): Authorization {
    return policy;
  }
  table = table;
  form(): Schema {
    return Schema.make([TextInput.make("reference")]);
  }
  relations(): readonly RelationManager[] {
    return [
      RelationManager.make("items")
        .table((own) =>
          own.columns([TextColumn.make("reference")]).filters([customer.searchable()]),
        )
        .authorize({ view: (user) => (user as { id: string }).id !== "eve" }),
    ];
  }
}

let app: INestApplication | undefined;
let api: string;

type Options = Parameters<typeof PanelModule.forRoot>[0];
async function boot(resources: NonNullable<Options["resources"]>): Promise<void> {
  const reference = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        dataAdapter: MemoryAdapter,
        guards: [HeaderGuard],
        resources,
      }),
    ],
  }).compile();
  app = reference.createNestApplication();
  app.useLogger(false);
  await app.listen(0, "127.0.0.1");
  api = `${await app.getUrl()}/admin/api`;
}

beforeEach(() => {
  policy = {};
  asked = [];
});
afterEach(async () => {
  await app?.close();
  app = undefined;
});

const get = async (
  path: string,
  user = "ada",
): Promise<{
  status: number;
  body: {
    options?: { value: string; label: string }[];
    rows?: Row[];
    filters?: Record<string, string>;
    columns?: { filters: FilterNode[] };
  };
}> => {
  const response = await fetch(`${api}/${path}`, { headers: { "x-user": user } });
  return {
    status: response.status,
    body: (await response.json()) as Awaited<ReturnType<typeof get>>["body"],
  };
};
const references = (rows: readonly Row[] | undefined): unknown[] =>
  (rows ?? []).map((row) => row["reference"]);

describe("a list with a filter by a relation", () => {
  beforeEach(async () => {
    await boot([OrdersResource]);
  });

  it("reads none of its choices until they are asked for", async () => {
    const { body } = await get("orders/records");
    expect(asked.map((one) => one.model)).toEqual(["Order"]);
    expect(body.columns?.filters[0]).toEqual({
      type: "SelectFilter",
      name: "customerId",
      relationship: true,
      searchable: true,
    });
  });

  it("narrows by the key as the column holds it, and names the row", async () => {
    // The sixtieth, which the first fifty choices do not have.
    const { body } = await get("orders/records?filter.customerId=60");
    expect(references(body.rows)).toEqual(["B"]);
    expect(body.filters).toEqual({ customerId: "60" });
    expect(body.columns?.filters[0]?.options).toEqual([
      { value: "60", label: "Customer 60" },
    ]);
    // One read for the name, by its key, and it counts nothing.
    expect(asked.map((one) => one.model).sort()).toEqual(["Customer", "Order"]);
    expect(asked.find((one) => one.model === "Customer")).toEqual({
      model: "Customer",
      clauses: [{ path: "id", operator: "equals", value: 60 }],
      take: 1,
      count: false,
    });
  });

  it("answers with the key as its choices write it", async () => {
    // Otherwise the row in use is not the one of that name in the list.
    const { body } = await get("orders/records?filter.customerId=060");
    expect(references(body.rows)).toEqual(["B"]);
    expect(body.filters).toEqual({ customerId: "60" });
  });

  it("still narrows where the row is gone, and has no name to give", async () => {
    const { body } = await get("orders/records?filter.customerId=99");
    expect(references(body.rows)).toEqual(["C"]);
    expect(body.filters).toEqual({ customerId: "99" });
    expect(body.columns?.filters[0]).not.toHaveProperty("options");
  });

  it.each(["abc", "1.5", "99999999999", "%20"])(
    "drops a key nobody could have: %s",
    async (wrong) => {
      const { status, body } = await get(`orders/records?filter.customerId=${wrong}`);
      expect(status).toBe(200);
      expect(body.rows).toHaveLength(3);
      expect(body).not.toHaveProperty("filters");
      expect(asked).toHaveLength(1);
    },
  );

  it("exports the same rows, and reads nobody's name for it", async () => {
    const answer = await fetch(
      `${api}/orders/actions/ExportAction/export?filter.customerId=60`,
    );
    expect(await answer.text()).toBe("Reference\r\nB\r\n");
    expect(asked.map((one) => one.model)).toEqual(["Order"]);
  });
});

describe("the choices", () => {
  beforeEach(async () => {
    await boot([OrdersResource]);
  });
  const at = "orders/filters/customerId/options";

  it("are the first fifty by name, with a key a link can carry", async () => {
    const { status, body } = await get(at);
    expect(status).toBe(200);
    expect(body.options).toHaveLength(50);
    expect(body.options?.[0]).toEqual({ value: "1", label: "Customer 01" });
    expect(asked).toEqual([
      {
        model: "Customer",
        take: 50,
        sort: [{ path: "name", direction: "asc" }],
        count: false,
      },
    ]);
  });

  it("are searched by their name and by nothing else", async () => {
    const { body } = await get(`${at}?term=%2060%20&paths=since`);
    expect(body.options).toEqual([{ value: "60", label: "Customer 60" }]);
    expect(asked[0]?.search).toEqual({ term: "60", paths: ["name"] });
  });

  it("are not searched where the filter did not say so", async () => {
    const { body } = await get("orders/filters/client/options?term=60");
    expect(body.options).toHaveLength(50);
    expect(asked[0]).not.toHaveProperty("search");
  });

  it("cap what is searched for, like every other term", async () => {
    await get(`${at}?term=${"a".repeat(5000)}`);
    expect(asked[0]?.search?.term.length).toBeLessThanOrEqual(200);
  });

  it.each([
    ["a filter nobody declared", "orders/filters/passwordHash/options"],
    ["one with a list of its own", "orders/filters/reference/options"],
    ["a resource nobody declared", "ghosts/filters/customerId/options"],
  ])("do not exist for %s", async (_, path) => {
    expect((await get(path)).status).toBe(404);
    expect(asked).toEqual([]);
  });

  it("are refused to whoever the list is refused to", async () => {
    policy = { viewAny: (user) => (user as { id: string }).id === "ada" };
    expect((await get(at)).status).toBe(200);
    expect((await get(at, "eve")).status).toBe(404);
    // Deciding row by row, it has no list, so it has no filters either.
    policy = { view: () => true };
    expect((await get(at)).status).toBe(404);
  });

  it("are a relation manager's too, under its own policy", async () => {
    const under = "orders/1/relations/items";
    const { body } = await get(`${under}/filters/customerId/options?term=60`);
    expect(body.options).toEqual([{ value: "60", label: "Customer 60" }]);
    expect((await get(`${under}/filters/customerId/options`, "eve")).status).toBe(404);
    expect((await get(`${under}/filters/client/options`)).status).toBe(404);
    expect(
      (await get("orders/77/relations/items/filters/customerId/options")).status,
    ).toBe(404);
  });
});

describe("the boot", () => {
  const refuses = async (filter: SelectFilter, manager = false): Promise<string> => {
    @PanelResource({ model: "Order", slug: "orders" })
    class Wrong {
      table(): Table {
        const own = Table.make().columns([TextColumn.make("reference")]);
        return manager ? own : own.filters([filter]);
      }
      form(): Schema {
        return Schema.make([TextInput.make("reference")]);
      }
      relations(): readonly RelationManager[] {
        return manager
          ? [
              RelationManager.make("items").table((own) =>
                own.columns([TextColumn.make("reference")]).filters([filter]),
              ),
            ]
          : [];
      }
    }
    return await boot([Wrong]).then(
      () => "",
      (error: unknown) => String(error),
    );
  };
  const by = (name: string, relation: string, label = "name"): SelectFilter =>
    SelectFilter.make(name).relationship(relation, label);

  it.each([
    ["a relation the model does not have", by("customerId", "client"), "no relation"],
    ["a relation to many", by("items", "items"), "more than one row"],
    ["a relation the other table holds", by("invoice", "invoice"), "other table"],
    ["a relation of two columns", by("shopId", "shop"), "2 columns"],
    ["another column", by("customer", "customer"), "`customerId`"],
    ["a name nobody has", by("customerId", "customer", "title"), "`title`"],
    ["a name that is not text", by("customerId", "customer", "since"), "`since`"],
  ])("refuses %s", async (_, filter, said) => {
    expect(await refuses(filter)).toContain(said);
  });

  it("looks at a relation manager's filters too", async () => {
    expect(await refuses(by("customerId", "client"), true)).toContain("no relation");
  });

  it("takes one that points at its column", async () => {
    expect(await refuses(by("client", "customer").path("customerId"))).toBe("");
  });
});
