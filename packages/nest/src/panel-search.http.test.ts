/**
 * `GET /api/search` over HTTP.
 *
 * One route reading from every table at once, so most of what is here is about
 * what it leaves out: a column nobody declared, a resource this reader may not
 * list, an address they could not open.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { CanActivate, ExecutionContext, INestApplication } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { DataAdapter, Ir, ModelMeta, Page, Query, Row } from "@perchjs/core";
import { AvatarColumn, Schema, Table, TextColumn, TextEntry } from "@perchjs/core";
import { TextInput } from "@perchjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Authorization } from "./authorization.js";
import type { PanelAssets } from "./panel-assets.js";
import { PanelModule } from "./panel.module.js";
import { PanelPage } from "./custom-page.js";
import { PanelResource } from "./resource.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

const PERSON: ModelMeta = model({
  name: "Person",
  dbName: "Person",
  fields: [
    key(),
    scalar("name"),
    scalar("email"),
    scalar("passwordHash"),
    scalar("nickname"),
    scalar("bornAt", { type: "DateTime" }),
  ],
  labelField: "name",
});

/** A record with no name of its own, which is what a join row usually is. */
const SIGHTING: ModelMeta = model({
  name: "Sighting",
  dbName: "Sighting",
  fields: [key(), scalar("personId", { type: "Int" }), scalar("note")],
  relations: [
    {
      name: "person",
      type: "one",
      targetModel: "Person",
      relationName: "PersonToSighting",
      foreignKeyFields: ["personId"],
      referencedFields: ["id"],
      isRequired: true,
      isList: false,
    },
  ],
  labelField: "id",
});

const people = (count: number): Row[] =>
  Array.from({ length: count }, (_, at) => ({
    id: at + 1,
    name: `Ada ${String(at + 1)}`,
    email: `ada${String(at + 1)}@example.com`,
    passwordHash: "$2b$10$secret",
  }));

let asked: Query[] = [];
let rows: Record<string, readonly Row[]> = {};
let broken = new Set<string>();
let running = 0;
let most = 0;

const never = (): never => {
  throw new Error("not needed here");
};

@Injectable()
class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: [PERSON, SIGHTING] };
  }
  meta(name: string): ModelMeta {
    return name === "Person" ? PERSON : SIGHTING;
  }
  async findMany(query: Query): Promise<Page> {
    asked.push(query);
    running += 1;
    most = Math.max(most, running);
    await new Promise((done) => setTimeout(done, 5));
    running -= 1;
    if (broken.has(query.model)) throw new Error("the disk is on fire");
    const held = (rows[query.model] ?? []).slice(0, query.take);
    return { rows: held, total: held.length };
  }
  findOne = never;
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

const isAda = (user: unknown): boolean => (user as { id: string }).id === "ada";

/** What every resource below edits: only what is searched differs. */
class Form {
  form(): Schema {
    return Schema.make([TextInput.make("name")]);
  }
}

class NoteForm {
  form(): Schema {
    return Schema.make([TextInput.make("note")]);
  }
}

const table = (): Table =>
  Table.make().columns([
    TextColumn.make("name").searchable(),
    TextColumn.make("email").label("Address").searchable(),
  ]);

@PanelResource({
  model: "Person",
  slug: "people",
  pluralLabel: "People",
  icon: "users",
})
class PeopleResource extends Form {
  table = table;
}

let app: INestApplication | undefined;

function assets(): PanelAssets {
  const directory = mkdtempSync(join(tmpdir(), "perch-search-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  return {
    directory,
    entries: { "panel.js": "panel-a1b2c3d4.js", "panel.css": "panel-e5f6a7b8.css" },
    chunks: [],
  };
}

type Options = Parameters<typeof PanelModule.forRoot>[0];

async function boot(options: Partial<Options>): Promise<string> {
  const reference = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        dataAdapter: MemoryAdapter,
        guards: [HeaderGuard],
        assets: assets(),
        ...options,
      }),
    ],
  }).compile();
  app = reference.createNestApplication();
  app.useLogger(false);
  await app.listen(0, "127.0.0.1");
  return await app.getUrl();
}

interface Answer {
  readonly term: string;
  readonly pages: readonly { label: string; href: string; icon?: string }[];
  readonly groups: readonly {
    label: string;
    icon?: string;
    failed?: true;
    more?: string;
    results: readonly {
      title: string;
      href: string;
      details: readonly { path: string; label?: string; value: string }[];
    }[];
  }[];
}

async function search(url: string, term: string, user = "nobody"): Promise<Answer> {
  const answer = await fetch(
    `${url}/admin/api/search?search=${encodeURIComponent(term)}`,
    { headers: { "x-user": user } },
  );
  expect(answer.status).toBe(200);
  return (await answer.json()) as Answer;
}

beforeEach(() => {
  asked = [];
  rows = { Person: people(2), Sighting: [] };
  broken = new Set();
  running = 0;
  most = 0;
});

afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe("what is searched", () => {
  it("asks for the columns the table declared, a page's worth and no count", async () => {
    const url = await boot({ resources: [PeopleResource] });
    await search(url, "ada");

    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({
      model: "Person",
      search: { term: "ada", paths: ["name", "email"] },
      take: 6,
      count: false,
    });
    // Neither asked for nor lifted: the rows somebody deleted stay out.
    expect(asked[0]).not.toHaveProperty("deleted");
  });

  it("answers with a name, what else was searched, and nothing undeclared", async () => {
    rows["Person"] = people(1);
    const url = await boot({ resources: [PeopleResource] });
    const answer = await search(url, "ada");

    expect(answer.groups).toEqual([
      {
        label: "People",
        icon: "users",
        results: [
          {
            title: "Ada 1",
            href: "/admin/people/1/edit",
            details: [{ path: "email", label: "Address", value: "ada1@example.com" }],
          },
        ],
      },
    ]);
    expect(JSON.stringify(answer)).not.toContain("secret");
  });

  it("leaves out a resource with no searchable column, and one that said no", async () => {
    @PanelResource({ model: "Person", slug: "mute" })
    class MuteResource extends Form {
      table = (): Table => Table.make().columns([TextColumn.make("name")]);
    }
    @PanelResource({ model: "Person", slug: "tableless" })
    class TablelessResource extends Form {}
    @PanelResource({ model: "Person", slug: "out" })
    class OutResource extends Form {
      table = table;
      globalSearch = false;
    }

    const url = await boot({
      resources: [MuteResource, TablelessResource, OutResource],
    });
    const answer = await search(url, "ada");

    expect(answer.groups).toEqual([]);
    expect(asked).toEqual([]);
  });

  it("reads nothing at all for a term that is nothing", async () => {
    const url = await boot({ resources: [PeopleResource] });

    expect(await search(url, "   ")).toEqual({ term: "", pages: [], groups: [] });
    const bare = await fetch(`${url}/admin/api/search`);
    expect(await bare.json()).toEqual({ term: "", pages: [], groups: [] });
    expect(asked).toEqual([]);
  });

  it("cuts a term where a list cuts one", async () => {
    const url = await boot({ resources: [PeopleResource] });
    const answer = await search(url, "a".repeat(5000));

    expect(answer.term).toHaveLength(200);
    expect(asked[0]?.search?.term).toHaveLength(200);
  });
});

describe("who it answers", () => {
  it("finds nothing in a resource this reader may not list", async () => {
    @PanelResource({ model: "Person", slug: "gated", pluralLabel: "Gated" })
    class GatedResource extends Form {
      table = table;
      can: Authorization = { viewAny: isAda };
    }
    const url = await boot({ resources: [GatedResource] });

    expect(await search(url, "gated")).toEqual({
      term: "gated",
      pages: [],
      groups: [],
    });
    expect(asked).toEqual([]);
    expect((await search(url, "ada", "ada")).groups).toHaveLength(1);
  });

  it("leaves out a resource that decides row by row, as its list does", async () => {
    @PanelResource({ model: "Person", slug: "scoped" })
    class ScopedResource extends Form {
      table = table;
      can: Authorization = { view: () => true };
    }
    const url = await boot({ resources: [ScopedResource] });

    expect((await search(url, "ada")).groups).toEqual([]);
    expect(asked).toEqual([]);
  });

  it("neither searches nor shows a column this reader is not given", async () => {
    @PanelResource({ model: "Person", slug: "partial" })
    class PartialResource extends Form {
      table = (): Table =>
        Table.make().columns([
          TextColumn.make("name").searchable().visible(isAda),
          TextColumn.make("email").searchable(),
        ]);
      // Named by the author, and still not this reader's to see.
      globalSearch = { title: "name", details: ["name", "email"] };
    }
    rows["Person"] = people(1);
    const url = await boot({ resources: [PartialResource] });
    const answer = await search(url, "ada");

    expect(asked[0]?.search?.paths).toEqual(["email"]);
    expect(JSON.stringify(answer)).not.toContain("Ada 1");
    expect(answer.groups[0]?.results[0]).toMatchObject({
      title: "Person 1",
      details: [{ path: "email", value: "ada1@example.com" }],
    });
    expect((await search(url, "ada", "ada")).groups[0]?.results[0]?.title).toBe(
      "Ada 1",
    );
  });
});

describe("where a result goes", () => {
  it("goes to the View page where there is one", async () => {
    @PanelResource({ model: "Person", slug: "read" })
    class ReadResource extends Form {
      table = table;
      infolist = (): Schema => Schema.make([TextEntry.make("name")]);
    }
    const url = await boot({ resources: [ReadResource] });

    expect((await search(url, "ada")).groups[0]?.results[0]?.href).toBe(
      "/admin/read/1",
    );
  });

  it("goes to the list, narrowed, for a row this reader may not edit", async () => {
    @PanelResource({ model: "Person", slug: "own" })
    class OwnResource extends Form {
      table = table;
      can: Authorization = { update: (_, row) => (row as Row)["id"] === 1 };
    }
    const url = await boot({ resources: [OwnResource] });

    expect(
      (await search(url, "ada & co")).groups[0]?.results.map((one) => one.href),
    ).toEqual(["/admin/own/1/edit", "/admin/own?search=ada%20%26%20co"]);
  });

  it("keeps five, and says where the rest are", async () => {
    rows["Person"] = people(9);
    const url = await boot({ resources: [PeopleResource] });
    const [group] = (await search(url, "ada")).groups;

    expect(group?.results).toHaveLength(5);
    expect(group?.more).toBe("/admin/people?search=ada");
  });

  it("does not offer more where there are exactly five", async () => {
    rows["Person"] = people(5);
    const url = await boot({ resources: [PeopleResource] });
    const [group] = (await search(url, "ada")).groups;

    expect(group?.results).toHaveLength(5);
    expect(group).not.toHaveProperty("more");
  });
});

describe("what a result says", () => {
  it("names a row with no name by its resource and its key", async () => {
    @PanelResource({ model: "Sighting", slug: "sightings" })
    class SightingResource extends NoteForm {
      table = (): Table =>
        Table.make().columns([
          TextColumn.make("person.name").label("Seen by").searchable(),
          TextColumn.make("note").searchable(),
        ]);
    }
    rows["Sighting"] = [
      { id: 7, note: null, person: { id: 1, name: "Ada", email: "x" } },
    ];
    const url = await boot({ resources: [SightingResource] });
    const [group] = (await search(url, "ada")).groups;

    // Loaded with the rows: a query for each would be one a keystroke a row.
    expect(asked[0]?.include).toEqual({ person: true });
    expect(group?.results).toEqual([
      {
        title: "Sighting 7",
        href: "/admin/sightings/7/edit",
        details: [{ path: "person.name", label: "Seen by", value: "Ada" }],
      },
    ]);
  });

  it("loads what the author named, a relation no column reads included", async () => {
    @PanelResource({ model: "Sighting", slug: "named" })
    class NamedResource extends NoteForm {
      table = (): Table => Table.make().columns([TextColumn.make("note").searchable()]);
      globalSearch = { title: "person.name", details: ["person.email"] };
    }
    rows["Sighting"] = [{ id: 7, note: "x", person: { name: "Ada", email: "a@b.c" } }];
    const url = await boot({ resources: [NamedResource] });

    expect((await search(url, "x")).groups[0]?.results[0]).toMatchObject({
      title: "Ada",
      details: [{ path: "person.email", value: "a@b.c" }],
    });
    expect(asked[0]?.include).toEqual({ person: true });
  });

  it("takes a title a column works out, and the face stays out of it", async () => {
    @PanelResource({ model: "Person", slug: "worked" })
    class WorkedResource extends Form {
      table = (): Table =>
        Table.make().columns([
          AvatarColumn.make("name").description("email").searchable(),
          TextColumn.make("nickname").value((row) => `Dr ${String(row["name"])}`),
        ]);
      globalSearch = { title: "nickname" };
    }
    rows["Person"] = people(1);
    const url = await boot({ resources: [WorkedResource] });

    expect((await search(url, "ada")).groups[0]?.results[0]).toMatchObject({
      title: "Dr Ada 1",
      details: [{ path: "name", value: "Ada 1" }],
    });
  });
});

describe("what goes wrong", () => {
  it("keeps one resource's failure to itself, and says so", async () => {
    @PanelResource({ model: "Sighting", slug: "sightings", pluralLabel: "Sightings" })
    class SightingResource extends NoteForm {
      table = (): Table => Table.make().columns([TextColumn.make("note").searchable()]);
    }
    broken.add("Sighting");
    const url = await boot({ resources: [PeopleResource, SightingResource] });
    const { groups } = await search(url, "ada");

    expect(groups.map((one) => [one.label, one.results.length, one.failed])).toEqual([
      ["People", 2, undefined],
      ["Sightings", 0, true],
    ]);
    // What happened is for the log. The reader is told that it did.
    expect(JSON.stringify(groups)).not.toContain("fire");
  });

  it("asks five resources at a time, and answers in the menu's order", async () => {
    const resources = Array.from({ length: 12 }, (_, at) => {
      class Numbered extends Form {
        table = table;
      }
      PanelResource({
        model: "Person",
        slug: `r${String(at)}`,
        pluralLabel: `Resource ${String(at)}`,
        navigationSort: -at,
      })(Numbered);
      return Numbered;
    });
    const url = await boot({ resources });
    const { groups } = await search(url, "ada");

    expect(asked).toHaveLength(12);
    expect(most).toBe(5);
    expect(groups.map((one) => one.label)).toEqual(
      Array.from({ length: 12 }, (_, at) => `Resource ${String(11 - at)}`),
    );
  });
});

describe("the menu", () => {
  it("is searched by name, pages included, and no badge is counted for it", async () => {
    let counted = 0;
    @PanelResource({
      model: "Person",
      slug: "crew",
      pluralLabel: "Crew",
      icon: "users",
    })
    class CrewResource extends Form {
      navigationBadge = (): string => {
        counted += 1;
        return "3";
      };
    }
    @PanelPage({ path: "crew-report", label: "Crew report" })
    class ReportPage {
      schema(): Schema {
        return Schema.make([]);
      }
    }
    @PanelPage({ path: "crew-secrets", label: "Crew secrets" })
    class SecretPage {
      can: Authorization = { viewAny: isAda };
      schema(): Schema {
        return Schema.make([]);
      }
    }
    const url = await boot({
      resources: [CrewResource, PeopleResource],
      pages: [ReportPage, SecretPage],
    });

    expect((await search(url, "CREW")).pages).toEqual([
      { label: "Crew", href: "/admin/crew", icon: "users" },
      { label: "Crew report", href: "/admin/crew-report" },
    ]);
    // A badge is a query, and this is asked on almost every keystroke.
    expect(counted).toBe(0);
  });
});

describe("a declaration that cannot work", () => {
  const refusal = async (globalSearch: object, columns = table): Promise<string> => {
    class Declared extends Form {
      table = columns;
      globalSearch = globalSearch;
    }
    PanelResource({ model: "Person", slug: "declared" })(Declared);
    return await boot({ resources: [Declared] }).then(
      () => "booted",
      (error: unknown) => (error as Error).message,
    );
  };

  it("stops the boot on a path that reads nothing", async () => {
    expect(await refusal({ title: "nmae" })).toMatch(/nmae.*search result/s);
    expect(await refusal({ details: ["boss.name"] })).toMatch(/boss/);
  });

  it("stops the boot on a value that is not a line of text", async () => {
    expect(await refusal({ details: ["bornAt"] })).toMatch(/bornAt.*DateTime/s);
  });

  it("stops the boot where nothing is searched for it to describe", async () => {
    expect(
      await refusal({ title: "name" }, () =>
        Table.make().columns([TextColumn.make("name")]),
      ),
    ).toMatch(/searchable/);
  });

  it("boots on one that can", async () => {
    expect(await refusal({ title: "name", details: ["email"] })).toBe("booted");
  });
});
