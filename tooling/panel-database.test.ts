/**
 * The panel, served by the real adapter, against a real PostgreSQL.
 *
 * Every HTTP test in @perchjs/nest writes its own adapter by hand — fourteen of
 * them — and each is written to satisfy the route under test. That proves the
 * routes agree with a fake. `tooling/database.test.ts` proves the adapter
 * agrees with PostgreSQL. Nothing has ever joined the two, so a shape the real
 * adapter returns and no fake imitates would leave both suites green.
 *
 * It lives here for the same reason the other one does: it spans @perchjs/nest,
 * @perchjs/prisma and the generated IR, and no package may depend on another.
 *
 * `tooling/database.test.ts` is what fails in CI when DATABASE_URL is missing;
 * one guard for the variable both files read is enough.
 *
 * It owns its rows, not the database. Vitest runs files in parallel and that
 * other file shares this schema, so anything global here — a wipe, a total over
 * every row — is a race. Measured: four runs in five failed before every
 * assertion was scoped to what this file created.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { SCHEMAS } from "./schemas.ts";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type {
  DataAdapter,
  Ir,
  OpenedOn,
  Row,
  Schema as SchemaTree,
  Table as TableTree,
} from "@perchjs/core";
import {
  DateTimePicker,
  ExportAction,
  Grid,
  Repeater,
  Schema,
  Section,
  Table,
  TextColumn,
  SchemaFilter,
  SelectFilter,
  TextFilter,
  Select,
  TextInput,
  TrashedFilter,
  TextInputColumn,
} from "@perchjs/core";
import { PrismaDataAdapter } from "@perchjs/prisma";
import { PanelModule, PanelResource, RelationManager } from "@perchjs/nest";

const DATABASE_URL = process.env["DATABASE_URL"];
const withDatabase = DATABASE_URL === undefined ? describe.skip : describe;

let pool: pg.Pool | undefined;
let client: { $disconnect: () => Promise<void> } | undefined;
let adapter: DataAdapter;

/**
 * What a host has to write to use the real adapter, and the reason this test
 * exists as much as the queries do: `dataAdapter` is built by Nest's container,
 * and `PrismaDataAdapter` takes a client and an IR. Nothing else in the
 * repository had ever written this class.
 *
 * No `@Injectable()`: it takes no constructor arguments, so there is nothing
 * for the container to look up.
 */
class AppAdapter implements DataAdapter {
  ir = () => adapter.ir();
  meta = (model: string) => adapter.meta(model);
  findMany: DataAdapter["findMany"] = (query) => adapter.findMany(query);
  findOne: DataAdapter["findOne"] = (model, id, include) =>
    adapter.findOne(model, id, include);
  create: DataAdapter["create"] = (model, data) => adapter.create(model, data);
  update: DataAdapter["update"] = (model, id, data) => adapter.update(model, id, data);
  delete: DataAdapter["delete"] = (model, ids) => adapter.delete(model, ids);
  forceDelete: DataAdapter["forceDelete"] = (model, ids) =>
    adapter.forceDelete(model, ids);
  restore: DataAdapter["restore"] = (model, ids) => adapter.restore(model, ids);
  attach: DataAdapter["attach"] = (model, id, relation, targets) =>
    adapter.attach(model, id, relation, targets);
  detach: DataAdapter["detach"] = (model, id, relation, targets) =>
    adapter.detach(model, id, relation, targets);
  aggregate: DataAdapter["aggregate"] = (query) => adapter.aggregate(query);
  groupBy: DataAdapter["groupBy"] = (query) => adapter.groupBy(query);
  transaction: DataAdapter["transaction"] = (fn) => adapter.transaction(fn);
}

/**
 * Declared without decorator syntax, which is off outside `@perchjs/nest` and
 * deliberately so. A decorator is a function; it is applied below as one.
 */
class AuthorResource {
  table(): TableTree {
    return Table.make()
      .columns([
        TextColumn.make("name").label("Name").sortable().searchable(),
        // Through a relation, which is what no fake ever has to resolve.
        TextColumn.make("country.name").label("Country"),
        // Worked out, under a name no table here has.
        TextColumn.make("card").value(
          (row) => `${String(row["name"])} <${String(row["email"])}>`,
        ),
      ])
      .filters([TextFilter.make("email").label("Email contains")]);
  }

  form(): SchemaTree {
    return Schema.make([
      Section.make("Author").schema([
        TextInput.make("name").label("Name").required(),
        TextInput.make("email").label("Email").required(),
      ]),
      // A hasMany written in the same request as its parent.
      Repeater.make("posts")
        .label("Posts")
        .schema([TextInput.make("title").label("Title").required()]),
    ]);
  }
}

PanelResource({ model: "Author", slug: "authors" })(AuthorResource);

/** A whole number, in a box that says so and in one that does not. */
class MemberResource {
  form(): SchemaTree {
    return Schema.make([
      TextInput.make("name").required(),
      TextInput.make("email").required(),
      TextInput.make("countryId").numeric(),
      Repeater.make("posts").schema([
        TextInput.make("title").required(),
        Repeater.make("comments").schema([TextInput.make("body")]),
      ]),
    ]);
  }
}

PanelResource({ model: "Author", slug: "members" })(MemberResource);

/** Rows laid out in a grid, holding rows of their own. */
class WriterResource {
  form(): SchemaTree {
    return Schema.make([
      TextInput.make("name").required(),
      Repeater.make("articles")
        .relationship("posts")
        .schema([
          Grid.make(2).schema([TextInput.make("title").required()]),
          Repeater.make("comments").schema([TextInput.make("body")]),
        ]),
    ]);
  }
}

PanelResource({ model: "Author", slug: "writers" })(WriterResource);

/** The same rows beside the record, each opened in a form of its own. */
class EditorResource {
  form(): SchemaTree {
    return Schema.make([TextInput.make("name")]);
  }
  relations(): readonly RelationManager[] {
    return [
      RelationManager.make("posts")
        .table((table) => table.columns([TextColumn.make("title")]))
        .form((schema) =>
          schema.schema([
            TextInput.make("title"),
            Repeater.make("comments").schema([TextInput.make("body")]),
          ]),
        ),
    ];
  }
}

PanelResource({ model: "Author", slug: "editors" })(EditorResource);

/** Unique at both depths, over a model that marks its rows rather than destroying them. */
class NationResource {
  table(): TableTree {
    return Table.make()
      .columns([
        TextColumn.make("name"),
        TextColumn.make("amount").money("EUR"),
        TextColumn.make("tally"),
        TextColumn.make("deletedAt").dateTime({ timezone: "Asia/Tokyo" }),
      ])
      .filters([TextFilter.make("name"), TrashedFilter.make()])
      .headerActions([ExportAction.make()]);
  }
  form(): SchemaTree {
    return Schema.make([
      TextInput.make("name").required().unique(),
      TextInput.make("amount").numeric(0.01),
      TextInput.make("tally").numeric(1).unique(),
      DateTimePicker.make("foundedOn").date(),
      Repeater.make("authors").schema([
        TextInput.make("name"),
        TextInput.make("email").unique(),
      ]),
    ]);
  }
  relations(): readonly RelationManager[] {
    return [
      RelationManager.make("authors")
        .table((table) => table.columns([TextColumn.make("email")]))
        .form((schema) =>
          schema.schema([TextInput.make("name"), TextInput.make("email").unique()]),
        ),
    ];
  }
}

PanelResource({ model: "Country", slug: "nations" })(NationResource);

/** Unique on the row of a manager's form, and on a cell written in a table. */
class InviteResource {
  form(): SchemaTree {
    return Schema.make([
      TextInput.make("name"),
      TextInput.make("email").unique(),
      Select.make("countryId")
        .relationship("country", "name")
        .createOptionForm(Schema.make([TextInput.make("name").unique()])),
    ]);
  }
  table(): Table {
    return Table.make().columns([TextInputColumn.make("email")]);
  }
}

PanelResource({ model: "Author", slug: "invites" })(InviteResource);

/** A choice among the rows of another table, over the list and in the form. */
class ChosenResource {
  form(): SchemaTree {
    return Schema.make([
      TextInput.make("name"),
      Select.make("countryId").relationship("country", "name").optionsLimit(1),
    ]);
  }
  table(): Table {
    return Table.make()
      .columns([TextColumn.make("name")])
      .filters([
        SchemaFilter.make("from")
          .schema([
            Select.make("countryId").relationship("country", "name").optionsLimit(1),
          ])
          .query(({ get }) => {
            const value = get("countryId");
            return value === undefined || value === ""
              ? []
              : [{ path: "countryId", operator: "equals", value }];
          }),
        SelectFilter.make("countryId").relationship("country", "name").searchable(),
      ]);
  }
}

PanelResource({ model: "Author", slug: "chosen" })(ChosenResource);

/** What two people have open at once: a row, the same row under its parent. */
class PieceResource {
  form(): SchemaTree {
    return Schema.make([TextInput.make("title").required(), TextInput.make("body")]);
  }
  table(): Table {
    return Table.make().columns([TextInputColumn.make("title")]);
  }
}

PanelResource({ model: "Post", slug: "pieces" })(PieceResource);

class DeskResource {
  form(): SchemaTree {
    return Schema.make([
      TextInput.make("name"),
      Repeater.make("posts").schema([TextInput.make("title")]),
    ]);
  }
  relations(): readonly RelationManager[] {
    return [
      RelationManager.make("posts")
        .table((table) => table.columns([TextColumn.make("title")]))
        .form((schema) =>
          schema.schema([TextInput.make("title"), TextInput.make("body")]),
        ),
    ];
  }
}

PanelResource({ model: "Author", slug: "desks" })(DeskResource);

function assets(): {
  directory: string;
  entries: Record<string, string>;
  chunks: readonly string[];
} {
  const directory = mkdtempSync(join(tmpdir(), "perch-panel-db-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  return {
    directory,
    entries: { "panel.js": "panel-a1b2c3d4.js", "panel.css": "panel-e5f6a7b8.css" },
    // Empty, and required: the asset route reads this as its allowlist, and
    // the boot iterates it. Missing, the module threw before a single test in
    // this file ran — which nothing noticed, because it only runs where a
    // database exists, and that is CI alone.
    chunks: [],
  };
}

let app: INestApplication | undefined;
let url: string;

beforeAll(async () => {
  if (DATABASE_URL === undefined) return;

  pool = new pg.Pool({ connectionString: DATABASE_URL });
  const { PrismaClient } = (await import("./.generated/client/index.js")) as {
    PrismaClient: new (options: unknown) => { $disconnect: () => Promise<void> };
  };
  const { IR } = (await import("./.generated/ir.ts")) as { IR: Ir };

  client = new PrismaClient({ adapter: new PrismaPg(pool, { schema: SCHEMAS.panel }) });
  adapter = new PrismaDataAdapter({ client: client as never, ir: IR });

  const moduleRef = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        resources: [
          AuthorResource,
          WriterResource,
          EditorResource,
          NationResource,
          InviteResource,
          PieceResource,
          DeskResource,
          ChosenResource,
          MemberResource,
        ],
        dataAdapter: AppAdapter,
        assets: assets(),
      }),
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  url = await app.getUrl();
}, 120_000);

afterAll(async () => {
  await app?.close();
  await client?.$disconnect();
  await pool?.end();
});

/** Unique to this file, so the filter below cannot reach another one's rows. */
const READER = "ada.panel@example.com";
const WRITER = "grace.panel@example.com";
const EDITED = "joan.panel@example.com";

/**
 * Every list here is filtered to this file's own rows.
 *
 * `filter.<name>`, which is the declared filter's name and not a path: a
 * parameter no filter declares is dropped in silence, so a wrong shape here
 * reads as a list that matched everything.
 */
function records(email: string, extra = ""): string {
  return `${url}/admin/api/authors/records?filter.email=${encodeURIComponent(email)}${extra}`;
}

const COUNTRY = "Panel France";

/**
 * Removes what a previous run of this file left, and nothing else. Email and
 * country name are unique, so seeding twice would collide; wiping the tables
 * instead would take the other file's rows with it.
 */
async function clear(): Promise<void> {
  for (const [model, path, value] of [
    ["Author", "email", READER],
    ["Author", "email", WRITER],
    ["Author", "email", EDITED],
    ["Country", "name", COUNTRY],
  ] as const) {
    const page = await adapter.findMany({
      model,
      clauses: [{ path, operator: "equals", value }],
      // Marked ones included, or a row this already marked is a row it cannot
      // see and cannot destroy.
      deleted: "with",
    });
    // Posts go with their author: the schema cascades that one.
    //
    // `forceDelete`, because this means destroy. `delete` marks a
    // soft-deleting model, and `Country` is one, so a wipe using it left the
    // row behind to collide with its own unique name on the next run. That
    // went unseen for as long as these suites shared a schema with the one
    // that destroys everything in its own setup.
    await adapter.forceDelete(
      model,
      page.rows.map((row) => row["id"] as never),
    );
  }
}

withDatabase("the panel over the real adapter", () => {
  let reader: Row;

  beforeAll(async () => {
    await clear();
    const france = await adapter.create("Country", { set: { name: COUNTRY } });
    reader = await adapter.create("Author", {
      set: { email: READER, name: "Ada Lovelace" },
      relations: { country: { connect: [france["id"] as never] } },
    });
  }, 60_000);

  it("lists rows PostgreSQL returned, and a column that reached through a relation", async () => {
    const answer = await fetch(records(READER, "&with=country"));
    const body = (await answer.json()) as { rows: Row[]; total: number };

    expect(answer.status).toBe(200);
    expect(body.total).toBe(1);
    expect(body.rows[0]?.["name"]).toBe("Ada Lovelace");
    // The whole object, not its name alone: Prisma loads the entire related row,
    // and every column nobody declared has to have been left behind.
    expect(body.rows[0]?.["country"]).toEqual({ name: COUNTRY });
    // Built from a column nobody shows, which stays behind.
    expect(body.rows[0]?.["card"]).toBe(`Ada Lovelace <${READER}>`);
    expect(body.rows[0]).not.toHaveProperty("email");
  });

  it("filters on the text the reader typed", async () => {
    const found = (await (await fetch(records(READER))).json()) as { total: number };
    const missing = (await (await fetch(records("nobody@example.com"))).json()) as {
      total: number;
    };

    expect(found.total).toBe(1);
    expect(missing.total).toBe(0);
  });

  it("exports what PostgreSQL holds, to the last digit", async () => {
    // An amount and a key no double can hold, and a name a spreadsheet would
    // run. The driver answers objects of its own for the first two.
    const name = `=1+1, ${COUNTRY}`;
    const made = await adapter.create("Country", {
      set: { name, amount: "123456789012.05", tally: 9007199254740993n },
    });
    try {
      await adapter.delete("Country", [made["id"] as never]);
      const query = `filter.name=${encodeURIComponent("=1+1")}&filter.trashed=with`;
      const answer = await fetch(
        `${url}/admin/api/nations/actions/ExportAction/export?${query}`,
      );
      expect(answer.status).toBe(200);
      const text = await answer.text();
      expect(text.split("\r\n")[0]).toBe("Name,Amount,Tally,Deleted at (Asia/Tokyo)");
      expect(text.split("\r\n")[1]).toMatch(
        /^"'=1\+1, .+",123456789012\.05,9007199254740993,\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/,
      );
    } finally {
      await adapter.forceDelete("Country", [made["id"] as never]);
    }
  });

  it("finds a record from the search across the panel", async () => {
    // By the end of the name and in capitals, which is the comparison asked of
    // PostgreSQL. Seven resources read this database and one is searchable.
    const answer = await fetch(`${url}/admin/api/search?search=LOVELACE`);
    const { groups } = (await answer.json()) as {
      groups: { results: { title: string; href: string }[]; failed?: true }[];
    };

    expect(answer.status).toBe(200);
    expect(groups).toHaveLength(1);
    expect(groups[0]).not.toHaveProperty("failed");
    expect(groups[0]?.results).toContainEqual({
      title: "Ada Lovelace",
      href: `/admin/authors/${String(reader["id"])}/edit`,
      details: [],
    });
  });

  it("draws an edit page from a row the database holds", async () => {
    const id = reader["id"];

    const page = await (await fetch(`${url}/admin/authors/${String(id)}/edit`)).text();

    expect(page).toContain("Ada Lovelace");
  });

  it("saves through the whole chain, with its children, in one request", async () => {
    const answer = await fetch(`${url}/admin/api/authors`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        state: {
          name: "Grace Hopper",
          email: WRITER,
          // The keys a repeater's rows are addressed by are the client's, and
          // the row it writes is a child Prisma has to create nested.
          posts: ["a", "b"],
          "posts.a.title": "On compilers",
          "posts.b.title": "On bugs",
        },
      }),
    });

    expect(answer.status).toBe(200);

    const authors = await adapter.findMany({
      model: "Author",
      clauses: [{ path: "email", operator: "equals", value: WRITER }],
    });
    const saved = authors.rows[0];
    expect(saved?.["name"]).toBe("Grace Hopper");

    // Its own children, asked for by their parent: another file writing posts
    // at the same moment must not be able to change this answer.
    const posts = await adapter.findMany({
      model: "Post",
      clauses: [{ path: "authorId", operator: "equals", value: saved?.["id"] }],
    });
    expect(posts.rows.map((row) => row["title"]).sort()).toEqual([
      "On bugs",
      "On compilers",
    ]);
  });
});

/**
 * PostgreSQL keeps no null character in a text, and raises on one wherever it
 * arrives. A paste out of a PDF or a terminal carries them unseen, and a scanner
 * sends them on purpose: each was a 500 with a stack trace behind it.
 */
withDatabase("a null character", () => {
  const NUL = "\u0000";
  const post = (path: string, body: object, method = "POST"): Promise<Response> =>
    fetch(`${url}/admin/api/${path}`, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  beforeAll(clear);
  afterAll(clear);

  it("is left out of what a form saves", async () => {
    const answer = await post("authors", {
      state: { name: `A${NUL}da`, email: `${NUL}${READER}` },
    });
    expect(answer.status).toBe(200);
    expect(await answer.json()).not.toHaveProperty("errors");

    const { rows } = await adapter.findMany({
      model: "Author",
      clauses: [{ path: "email", operator: "equals", value: READER }],
    });
    expect(rows).toMatchObject([{ name: "Ada", email: READER }]);

    const edited = await post(
      `authors/${String(rows[0]?.["id"])}`,
      { state: { name: `Gr${NUL}ace` } },
      "PATCH",
    );
    expect(edited.status).toBe(200);
  });

  it.each([
    "api/authors/records?search=a%00da",
    "api/authors/records?filter.email=a%00da",
    "api/search?search=a%00da",
    "api/chosen/filters/countryId/options?term=a%00da",
    "authors?search=a%00da",
  ])("is left out of what an address asks: %s", async (path) => {
    expect((await fetch(`${url}/admin/${path}`)).status).toBe(200);
  });

  it("is no part of a key, so the address names no record", async () => {
    expect((await fetch(`${url}/admin/authors/1%00/edit`)).status).toBe(404);
  });
});

withDatabase("a link that names a row of another table", () => {
  const NAME = "Panel Atlantis";
  const EMAIL = "plato.panel@example.com";
  let country: Row;
  let author: Row;

  const list = async (key: string) => {
    const answer = await fetch(
      `${url}/admin/api/chosen/records?filter.from.countryId=${key}`,
    );
    return {
      status: answer.status,
      ...((await answer.json()) as {
        rows: Row[];
        filters?: Record<string, string>;
      }),
    };
  };

  beforeAll(async () => {
    country = await adapter.create("Country", { set: { name: NAME } });
    author = await adapter.create("Author", {
      set: { email: EMAIL, name: "Plato" },
      relations: { country: { connect: [country["id"] as never] } },
    });
  });
  afterAll(async () => {
    if (DATABASE_URL === undefined) return;
    await adapter.forceDelete("Author", [author["id"] as never]);
    await adapter.forceDelete("Country", [country["id"] as never]);
  });

  it("still narrows once that row is deleted", async () => {
    const key = String(country["id"]);
    expect((await list(key)).rows).toEqual([
      expect.objectContaining({ name: "Plato" }),
    ]);

    // Marked, so the choices no longer have it. The rows that point at it stay.
    await adapter.delete("Country", [country["id"] as never]);
    const after = await list(key);
    expect(after.status).toBe(200);
    expect(after.rows).toEqual([expect.objectContaining({ name: "Plato" })]);
    expect(after.filters).toEqual({ "from.countryId": key });
  });

  it("is an empty list where no row ever had the key", async () => {
    expect(await list("2147483647")).toMatchObject({ status: 200, rows: [] });
  });

  it.each(["abc", "1.5", "99999999999"])(
    "narrows nothing, and says so, where none could: %s",
    async (key) => {
      const answer = await list(key);
      expect(answer.status).toBe(200);
      expect(answer.rows.length).toBeGreaterThan(0);
      expect(answer.filters).toBeUndefined();
    },
  );

  it("leaves a form standing on a key no row could have", async () => {
    const answer = await fetch(`${url}/admin/api/chosen/state`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        state: { name: "a", countryId: "abc" },
        operation: "create",
        dirtyPath: "name",
      }),
    });
    expect(answer.status).toBe(200);
  });

  it("is a message on the field once a form tries to save it", async () => {
    const at = `${url}/admin/api/chosen/${String(author["id"])}`;
    const save = async (state: Row): Promise<unknown> => {
      const answer = await fetch(at, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ state }),
      });
      expect(answer.status).toBe(200);
      return ((await answer.json()) as { errors?: unknown }).errors;
    };
    const gone = await adapter.create("Country", { set: { name: `${NAME} gone` } });
    await adapter.forceDelete("Country", [gone["id"] as never]);

    for (const countryId of [gone["id"], "abc", 99999999999]) {
      expect(await save({ name: "Plato", countryId })).toHaveProperty("countryId");
    }
    // The one it holds is marked as deleted by now, and stays where it is.
    expect(await save({ name: "Plato", countryId: country["id"] })).toBeUndefined();
    // Taken back.
    expect(await save({ name: "Plato", countryId: "" })).toBeUndefined();
    expect(
      (await adapter.findOne("Author", author["id"] as never))?.["countryId"],
    ).toBe(null);
  });

  it("is chosen by its name, and named once it is", async () => {
    const at = `${url}/admin/api/chosen`;
    const kept = await adapter.create("Country", { set: { name: `${NAME} kept` } });
    const key = String(kept["id"]);
    try {
      const offered = await fetch(
        `${at}/filters/countryId/options?term=${encodeURIComponent(`${NAME} KEPT`)}`,
      );
      expect(await offered.json()).toEqual({
        options: [{ value: key, label: `${NAME} kept` }],
      });

      const answer = await fetch(`${at}/records?filter.countryId=${key}`);
      const body = (await answer.json()) as {
        rows: Row[];
        columns: { filters: { name: string; options?: unknown }[] };
      };
      expect(body.rows).toEqual([]);
      expect(
        body.columns.filters.find((one) => one.name === "countryId")?.options,
      ).toEqual([{ value: key, label: `${NAME} kept` }]);
    } finally {
      await adapter.forceDelete("Country", [kept["id"] as never]);
    }
  });

  it.each(["abc", "99999999999"])("is no row at all for the key %s", async (key) => {
    const answer = await fetch(
      `${url}/admin/api/chosen/records?filter.countryId=${key}`,
    );
    expect(answer.status).toBe(200);
    expect(await answer.json()).not.toHaveProperty("filters");
  });

  it("answers a record no key could reach as one that is not there", async () => {
    const answer = await fetch(`${url}/admin/chosen/99999999999/edit`);
    expect(answer.status).toBe(404);
  });
});

withDatabase("a repeater, edited over the real adapter", () => {
  interface Saved {
    readonly errors?: unknown;
    readonly redirect?: string;
  }
  let author: string;
  let first: string;
  let second: string;

  type Page = {
    readonly state: Record<string, unknown>;
    readonly opened?: OpenedOn;
  };

  /** What the Edit page opens on, which is what a browser sends back. */
  async function page(slug: string): Promise<Page> {
    const html = await (await fetch(`${url}/admin/${slug}/${author}/edit`)).text();
    const held = /data-payload="([^"]*)"/.exec(html)?.[1] ?? "{}";
    return JSON.parse(
      held
        .replaceAll("&quot;", '"')
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&"),
    ) as Page;
  }

  async function opened(slug: string): Promise<Record<string, unknown>> {
    return (await page(slug)).state;
  }

  async function save(
    slug: string,
    state: Record<string, unknown>,
    from?: Page["opened"],
  ): Promise<Saved> {
    const answer = await fetch(`${url}/admin/api/${slug}/${author}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ state, opened: from }),
    });
    expect(answer.status).toBe(200);
    return (await answer.json()) as Saved;
  }

  async function titles(): Promise<readonly [string, unknown][]> {
    const { rows } = await adapter.findMany({
      model: "Post",
      clauses: [{ path: "authorId", operator: "equals", value: Number(author) }],
    });
    return rows.map((row) => [String(row["id"]), row["title"]]);
  }

  beforeEach(async () => {
    await clear();
    const row = await adapter.create("Author", {
      set: { email: EDITED, name: "Joan" },
      relations: {
        posts: {
          create: [
            {
              set: { title: "One" },
              relations: { comments: { create: [{ set: { body: "Nice" } }] } },
            },
            { set: { title: "Two" } },
          ],
        },
      },
    });
    author = String(row["id"]);
    const rows = await titles();
    [first, second] = [rows[0]?.[0] ?? "", rows[1]?.[0] ?? ""];
  });

  it.each([
    ["authors", "posts"],
    ["writers", "articles"],
  ])("opens %s on the rows there are", async (slug, path) => {
    const state = await opened(slug);

    expect(state[path]).toEqual([first, second]);
    expect(state[`${path}.${first}.title`]).toBe("One");
    expect(state[`${path}.${second}.title`]).toBe("Two");
  });

  it.each(["authors", "writers"])(
    "changes nothing when %s is saved as it was opened",
    async (slug) => {
      await save(slug, await opened(slug));
      await save(slug, await opened(slug));

      expect(await titles()).toEqual([
        [first, "One"],
        [second, "Two"],
      ]);
    },
  );

  it("edits, adds and removes rows laid out in a grid", async () => {
    const { state, opened: from } = await page("writers");

    await save(
      "writers",
      {
        ...state,
        articles: [second, "new"],
        [`articles.${second}.title`]: "Two, again",
        "articles.new.title": "Three",
      },
      from,
    );

    const after = await titles();
    expect(after.map(([, title]) => title)).toEqual(["Two, again", "Three"]);
    expect(after[0]?.[0]).toBe(second);
  });

  it("carries the rows a row holds", async () => {
    const state = await opened("writers");
    const [comment] = state[`articles.${first}.comments`] as string[];
    const path = `articles.${first}.comments.${String(comment)}.body`;
    expect(state[path]).toBe("Nice");

    await save("writers", { ...state, [path]: "Very nice" });

    const { rows } = await adapter.findMany({
      model: "Comment",
      clauses: [{ path: "postId", operator: "equals", value: Number(first) }],
    });
    expect(rows.map((row) => [String(row["id"]), row["body"]])).toEqual([
      [comment, "Very nice"],
    ]);
  });

  it("keeps the order the rows were added in, whichever was written last", async () => {
    // PostgreSQL gives back an updated row after the others, unless asked.
    await adapter.update("Post", Number(first), { set: { title: "One!" } });

    expect((await opened("authors"))["posts"]).toEqual([first, second]);
  });

  it("opens the form again once a row has a key of its own", async () => {
    // The page still holds the key it invented. Saved a second time under it,
    // the row would be deleted and written again.
    const state = await opened("authors");

    const added = await save("authors", {
      ...state,
      posts: [first, second, "new"],
      "posts.new.title": "Three",
    });
    const edited = await save("authors", await opened("authors"));

    expect(added.redirect).toBe(`/admin/authors/${author}/edit`);
    expect(edited.redirect).toBeUndefined();
  });

  it("keeps a row somebody else added while the form was open", async () => {
    const { state, opened: from } = await page("authors");
    await adapter.create("Post", {
      set: { title: "Theirs", authorId: Number(author) },
    });

    await save("authors", { ...state, posts: [first] }, from);

    // The one the reader removed is gone, and the one they never saw is not.
    expect((await titles()).map(([, title]) => title)).toEqual(["One", "Theirs"]);
  });

  it("does not bring back a row somebody else deleted", async () => {
    const { state, opened: from } = await page("authors");
    await adapter.delete("Post", [Number(second)]);

    const refused = await save("authors", { ...state, name: "Changed" }, from);

    expect(refused.errors).toEqual({
      posts: "Row 2 was deleted while this form was open. Remove it to save.",
    });
    expect(await titles()).toEqual([[first, "One"]]);

    const saved = await save("authors", { ...state, posts: [first] }, from);
    expect(saved.errors).toBeUndefined();
    expect(await titles()).toEqual([[first, "One"]]);
  });

  it("follows the same rule in a relation manager's form", async () => {
    const child = `${url}/admin/api/editors/${author}/relations/posts`;
    const send = async (path: string, method: string, body: unknown): Promise<Page> => {
      const answer = await fetch(`${child}${path}`, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      expect(answer.status).toBe(200);
      return (await answer.json()) as Page;
    };
    const left = async (): Promise<number> => {
      const { total } = await adapter.findMany({
        model: "Comment",
        clauses: [{ path: "postId", operator: "equals", value: Number(first) }],
      });
      return total;
    };

    const form = await send("/form", "POST", { childId: first });
    const state = { ...form.state, comments: [] };

    await send(`/${first}`, "PATCH", { state });
    expect(await left()).toBe(1);

    await send(`/${first}`, "PATCH", { state, opened: form.opened });
    expect(await left()).toBe(0);
  });
});

/** Everything this block writes, so that a second run finds none of it. */
const TAKEN = "taken.panel@example.com";
const FREE = "free.panel@example.com";
const NATIONS = ["Panel Unique A", "Panel Unique B"];

withDatabase("a unique field over the real adapter", () => {
  let holder: Row;
  let nation: Row;

  const sweep = async (): Promise<void> => {
    for (const [model, path, values] of [
      ["Author", "email", [TAKEN, FREE]],
      ["Country", "name", NATIONS],
    ] as const) {
      const { rows } = await adapter.findMany({
        model,
        clauses: [{ path, operator: "in", value: values }],
        deleted: "with",
      });
      await adapter.forceDelete(
        model,
        rows.map((row) => row["id"] as never),
      );
    }
  };

  const send = async (path: string, method: string, body: unknown): Promise<Answer> => {
    const answer = await fetch(`${url}/admin/api/${path}`, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: answer.status, ...((await answer.json()) as object) };
  };

  beforeEach(async () => {
    await sweep();
    holder = await adapter.create("Author", { set: { email: TAKEN, name: "Holder" } });
    nation = await adapter.create("Country", { set: { name: NATIONS[0] } });
  });
  afterAll(sweep);

  it("answers on the field rather than failing the write", async () => {
    const refused = await send("invites", "POST", {
      state: { name: "Other", email: TAKEN },
    });

    expect(refused.errors).toEqual({ email: "This value is already taken." });
  });

  it("says which field a column needs, where the form did not", async () => {
    const created = await send("invites", "POST", { state: { name: "Nobody" } });
    const changed = await send(`invites/${String(holder["id"])}`, "PATCH", {
      state: { name: null, email: TAKEN },
    });

    expect(created.errors).toEqual({ email: "This field is required." });
    expect(changed.errors).toEqual({ name: "This field is required." });
  });

  it("lets a record keep its own value", async () => {
    const saved = await send(`invites/${String(holder["id"])}`, "PATCH", {
      state: { name: "Renamed", email: TAKEN },
    });

    expect(saved.status).toBe(200);
    expect(saved.errors).toBeUndefined();
  });

  it("counts a row that is only marked as deleted, because the column does", async () => {
    await adapter.delete("Country", [nation["id"] as never]);

    const refused = await send("nations", "POST", {
      state: { name: NATIONS[0], authors: [] },
    });

    expect(refused.errors).toEqual({ name: "This value is already taken." });
  });

  it("reaches the rows of a repeater, in the model they are written to", async () => {
    const refused = await send(`nations/${String(nation["id"])}`, "PATCH", {
      state: {
        name: NATIONS[0],
        authors: ["a", "b"],
        "authors.a.name": "One",
        "authors.a.email": FREE,
        "authors.b.name": "Two",
        "authors.b.email": TAKEN,
      },
    });

    expect(refused.errors).toEqual({
      "authors.b.email": "This value is already taken.",
    });
  });

  it("holds on a cell written from the table", async () => {
    const other = await adapter.create("Author", {
      set: { email: FREE, name: "Other" },
    });

    const refused = await send(`invites/${String(other["id"])}/cell`, "PATCH", {
      path: "email",
      value: TAKEN,
    });

    expect(refused.status).toBe(200);
    expect(JSON.stringify(refused)).toContain("This value is already taken.");
  });

  it("holds in a relation manager's form, and in the dialog creating an option", async () => {
    const child = await send(
      `nations/${String(nation["id"])}/relations/authors`,
      "POST",
      { state: { name: "Child", email: TAKEN } },
    );
    const option = await send("invites/options/create", "POST", {
      path: "countryId",
      operation: "create",
      state: {},
      data: { name: NATIONS[0] },
    });

    expect(child.errors).toEqual({ email: "This value is already taken." });
    expect(option.errors).toEqual({ name: "This value is already taken." });
  });
});

withDatabase("a number somebody typed", () => {
  const NAME = "Panel Ledger";
  const EMAIL = "member.panel@example.com";

  const sweep = async (): Promise<void> => {
    for (const [model, path, value] of [
      ["Author", "email", EMAIL],
      ["Country", "name", NAME],
    ] as const) {
      const { rows } = await adapter.findMany({
        model,
        clauses: [{ path, operator: "equals", value }],
        deleted: "with",
      });
      await adapter.forceDelete(
        model,
        rows.map((row) => row["id"] as never),
      );
    }
  };
  beforeEach(sweep);
  afterAll(sweep);

  /** A browser sends what is in the box, and what is in a box is text. */
  const post = async (slug: string, state: object): Promise<Answer> => {
    const answer = await fetch(`${url}/admin/api/${slug}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ state }),
    });
    return { status: answer.status, ...((await answer.json()) as object) };
  };
  const ledger = (state: object): Promise<Answer> =>
    post("nations", { name: NAME, authors: [], ...state });
  const member = (countryId: unknown): Promise<Answer> =>
    post("members", { name: "Member", email: EMAIL, countryId, posts: [] });
  const stored = async (model: string, path: string, value: string) =>
    (
      await adapter.findMany({
        model,
        clauses: [{ path, operator: "equals", value }],
      })
    ).rows[0];

  it("is written as its column types it", async () => {
    const nation = await adapter.create("Country", { set: { name: NAME } });

    expect(await member(String(nation["id"]))).not.toHaveProperty("errors");
    expect((await stored("Author", "email", EMAIL))?.["countryId"]).toBe(nation["id"]);
  });

  it("keeps every digit of one longer than a number holds", async () => {
    const saved = await ledger({
      amount: "123456789012.05",
      tally: "9007199254740993",
    });

    expect(saved).not.toHaveProperty("errors");
    expect(saved.status).toBe(200);
    const row = await stored("Country", "name", NAME);
    expect(row?.["tally"]).toBe("9007199254740993");
    expect(String(row?.["amount"])).toBe("123456789012.05");
  });

  it("is nothing where the box was left empty", async () => {
    const saved = await ledger({ amount: "", tally: "", foundedOn: "" });
    expect(saved.status).toBe(200);
    expect(await stored("Country", "name", NAME)).toMatchObject({
      amount: null,
      tally: null,
      foundedOn: null,
    });
  });

  it("is looked for as a number where it has to be unique", async () => {
    expect((await ledger({ tally: "9007199254740993" })).status).toBe(200);
    const again = await post("nations", {
      name: `${NAME} again`,
      authors: [],
      tally: "9007199254740993",
    });
    expect(again.errors).toEqual({ tally: "This value is already taken." });
  });

  it("is refused on the field where the column cannot hold it", async () => {
    const big = "This number is too large.";
    const small = "This number is too small.";

    expect((await member("99999999999")).errors).toEqual({ countryId: big });
    expect((await member(-2147483649)).errors).toEqual({ countryId: small });
    expect((await member("1.5")).errors).toEqual({
      countryId: "Must be a whole number.",
    });
    expect((await ledger({ amount: "1000000000000" })).errors).toEqual({ amount: big });
    expect((await ledger({ tally: "9223372036854775808" })).errors).toEqual({
      tally: big,
    });
    expect(await stored("Country", "name", NAME)).toBeUndefined();
    expect(await stored("Author", "email", EMAIL)).toBeUndefined();
  });
});

interface Answer {
  readonly status: number;
  readonly errors?: Record<string, string>;
}

const DESK = "desk.panel@example.com";
const TAKES = "This changed while the form was open, and shows its new value now. ";
const KEEPS = "This changed while the form was open. What you typed is still here, ";

withDatabase("two people editing one record", () => {
  interface Page {
    readonly state: Record<string, unknown>;
    readonly opened?: OpenedOn;
  }
  interface Answer {
    readonly errors?: Record<string, string>;
    readonly payload?: Page;
    readonly opened?: OpenedOn;
  }
  let author: string;
  let post: string;

  const sweep = async (): Promise<void> => {
    const { rows } = await adapter.findMany({
      model: "Author",
      clauses: [{ path: "email", operator: "equals", value: DESK }],
    });
    await adapter.forceDelete(
      "Author",
      rows.map((row) => Number(row["id"])),
    );
  };

  async function send<T = Answer>(
    path: string,
    body: unknown,
    method = "PATCH",
  ): Promise<T> {
    const answer = await fetch(`${url}/admin/api/${path}`, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    expect(answer.status).toBe(200);
    return (await answer.json()) as T;
  }

  async function open(path: string): Promise<Page> {
    const html = await (await fetch(`${url}/admin/${path}/edit`)).text();
    const held = /data-payload="([^"]*)"/.exec(html)?.[1] ?? "{}";
    return JSON.parse(
      held
        .replaceAll("&quot;", '"')
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&"),
    ) as Page;
  }

  const save = (page: Page, change: Record<string, unknown>): Promise<Answer> =>
    send(`pieces/${post}`, {
      state: { ...page.state, ...change },
      opened: page.opened,
    });

  const stored = async (): Promise<Row> => {
    const row = await adapter.findOne("Post", Number(post));
    return { title: row?.["title"], body: row?.["body"] };
  };

  beforeEach(async () => {
    await sweep();
    const made = await adapter.create("Author", {
      set: { email: DESK, name: "Joan" },
      relations: { posts: { create: [{ set: { title: "Title", body: "Body" } }] } },
    });
    author = String(made["id"]);
    const { rows } = await adapter.findMany({
      model: "Post",
      clauses: [{ path: "authorId", operator: "equals", value: Number(author) }],
    });
    post = String(rows[0]?.["id"]);
  });
  afterAll(async () => {
    if (DATABASE_URL !== undefined) await sweep();
  });

  it("keeps the field the first one changed, and the second save writes both", async () => {
    const [a, b] = [await open(`pieces/${post}`), await open(`pieces/${post}`)];
    await save(a, { title: "By A" });

    const refused = await save(b, { body: "By B" });

    expect(refused.errors?.["title"]).toContain(TAKES);
    expect(refused.payload?.state).toEqual({ title: "By A", body: "By B" });
    expect(await stored()).toEqual({ title: "By A", body: "Body" });

    const again = await save(refused.payload as Page, {});
    expect(again.errors).toBeUndefined();
    expect(await stored()).toEqual({ title: "By A", body: "By B" });
  });

  it("asks once before replacing what the first one wrote", async () => {
    const [a, b] = [await open(`pieces/${post}`), await open(`pieces/${post}`)];
    await save(a, { title: "By A" });

    const refused = await save(b, { title: "By B" });

    expect(refused.errors?.["title"]).toContain(KEEPS);
    expect(refused.payload?.state["title"]).toBe("By B");
    expect((await stored())["title"]).toBe("By A");

    await save(refused.payload as Page, {});
    expect((await stored())["title"]).toBe("By B");
  });

  it("keeps a cell written while the form was open", async () => {
    const page = await open(`pieces/${post}`);
    await send(`pieces/${post}/cell`, { path: "title", value: "By cell" });

    await save(page, { body: "By B" });

    expect(await stored()).toEqual({ title: "By cell", body: "Body" });
  });

  it("follows the same rule in a relation manager's form", async () => {
    const child = `desks/${author}/relations/posts`;
    const page = await send<Page>(`${child}/form`, { childId: post }, "POST");
    await send(`pieces/${post}/cell`, { path: "title", value: "By A" });

    const state = { ...page.state, body: "By B" };
    const refused = await send(`${child}/${post}`, { state, opened: page.opened });

    expect(refused.errors?.["title"]).toContain(TAKES);
    expect((await stored())["title"]).toBe("By A");

    const { state: shown, opened } = refused.payload as Page;
    await send(`${child}/${post}`, { state: shown, opened });
    expect(await stored()).toEqual({ title: "By A", body: "By B" });
  });

  it("follows it in a repeater's row, saved for the parent's name", async () => {
    const page = await open(`desks/${author}`);
    await send(`pieces/${post}/cell`, { path: "title", value: "By A" });

    const refused = await send(`desks/${author}`, {
      state: { ...page.state, name: "Joan B" },
      opened: page.opened,
    });

    expect(Object.keys(refused.errors ?? {})).toEqual([`posts.${post}.title`]);
    expect((await stored())["title"]).toBe("By A");
  });

  it("lets one person save the same page twice", async () => {
    const page = await open(`pieces/${post}`);
    const once = await save(page, { title: "Once" });

    const twice = await save({ ...page, ...once }, { title: "Twice" });

    expect(twice.errors).toBeUndefined();
    expect((await stored())["title"]).toBe("Twice");
  });

  it("says so beside what else is wrong, and does not lose either", async () => {
    const page = await open(`pieces/${post}`);
    await send(`pieces/${post}/cell`, { path: "title", value: "By cell" });

    const refused = await save(page, { title: "" });
    expect(refused.errors?.["title"]).toContain(KEEPS);

    const again = await save(refused.payload as Page, {});
    expect(again.errors?.["title"]).toBeDefined();
    expect(again.errors?.["title"]).not.toContain(KEEPS);
    expect((await stored())["title"]).toBe("By cell");
  });

  it("writes for a script that says nothing about what it read", async () => {
    await send(`pieces/${post}`, { state: { title: "Script" } });

    expect(await stored()).toEqual({ title: "Script", body: "Body" });
  });
});
