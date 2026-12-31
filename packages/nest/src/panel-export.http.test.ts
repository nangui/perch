/**
 * `GET /api/:resource/actions/:action/export` over HTTP.
 *
 * One press hands over everything a list would show a page at a time, so what
 * is held here is that it hands over exactly that: the rows the list keeps, the
 * columns this reader is given, and nothing to anybody the list would refuse.
 */
import type { CanActivate, ExecutionContext, INestApplication } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { DataAdapter, Ir, ModelMeta, Page, Query, Row } from "@perchjs/core";
import {
  CreateAction,
  ExportAction,
  Schema,
  Table,
  TextColumn,
  TextFilter,
  TextInput,
  TrashedFilter,
} from "@perchjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Authorization } from "./authorization.js";
import { PanelModule } from "./panel.module.js";
import { PanelResource } from "./resource.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

const PERSON: ModelMeta = model({
  name: "Person",
  dbName: "Person",
  fields: [
    key(),
    scalar("name"),
    scalar("salary", { type: "Int" }),
    scalar("passwordHash"),
    scalar("deletedAt", { type: "DateTime", isRequired: false }),
  ],
  labelField: "name",
  hasSoftDelete: true,
});

let asked: Query[] = [];
let held: readonly Row[] = [];

const never = (): never => {
  throw new Error("not needed here");
};

@Injectable()
class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: [PERSON] };
  }
  meta(): ModelMeta {
    return PERSON;
  }
  async findMany(query: Query): Promise<Page> {
    asked.push(query);
    const rows = held.slice(query.skip ?? 0, (query.skip ?? 0) + (query.take ?? 0));
    return await Promise.resolve({ rows, total: held.length });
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

const table = (): Table =>
  Table.make()
    .columns([
      TextColumn.make("name").searchable().sortable(),
      TextColumn.make("salary").toggleable(true).visible(isAda),
    ])
    .filters([TextFilter.make("name"), TrashedFilter.make()])
    .defaultSort("name", "asc")
    .headerActions([CreateAction.make(), ExportAction.make().limit(3)]);

class Base {
  table = table;
  form(): Schema {
    return Schema.make([TextInput.make("name")]);
  }
}

@PanelResource({ model: "Person", slug: "people" })
class PeopleResource extends Base {}

let app: INestApplication | undefined;

type Options = Parameters<typeof PanelModule.forRoot>[0];

async function boot(resources: NonNullable<Options["resources"]>): Promise<string> {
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
  return await app.getUrl();
}

async function take(
  url: string,
  path = "people/actions/ExportAction/export",
  user = "nobody",
): Promise<Response> {
  return await fetch(`${url}/admin/api/${path}`, { headers: { "x-user": user } });
}

/** The bytes, because `text()` swallows the mark the file opens with. */
const file = async (answer: Response): Promise<string> =>
  Buffer.from(await answer.arrayBuffer()).toString("utf8");

beforeEach(() => {
  asked = [];
  held = [
    { id: 1, name: "Ada", salary: 10, passwordHash: "secret" },
    { id: 2, name: "Zoé", salary: 20, passwordHash: "secret" },
  ];
});

afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe("the file it answers", () => {
  it("is an attachment nobody keeps, named after the resource and the day", async () => {
    const answer = await take(await boot([PeopleResource]));

    expect(answer.status).toBe(200);
    expect(answer.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(answer.headers.get("content-disposition")).toMatch(
      /^attachment; filename="people-\d{4}-\d{2}-\d{2}\.csv"$/,
    );
    expect(answer.headers.get("cache-control")).toBe("no-store");
    expect(answer.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await file(answer)).toBe("\uFEFFName\r\nAda\r\nZoé\r\n");
  });

  it("carries a column somebody is given, switched off or not, and no other", async () => {
    const url = await boot([PeopleResource]);
    const path = "people/actions/ExportAction/export";

    expect(await file(await take(url, path, "ada"))).toBe(
      "\uFEFFName,Salary\r\nAda,10\r\nZoé,20\r\n",
    );
    expect(await file(await take(url, path, "bob"))).not.toMatch(/Salary|10|secret/);
  });

  it("is what a computed column works out", async () => {
    @PanelResource({ model: "Person", slug: "shouting" })
    class ShoutingResource extends Base {
      override table = (): Table =>
        Table.make()
          .columns([
            TextColumn.make("loud").value((row) => String(row["name"]).toUpperCase()),
          ])
          .headerActions([ExportAction.make()]);
    }
    const answer = await take(
      await boot([ShoutingResource]),
      "shouting/actions/ExportAction/export",
    );
    expect(await file(answer)).toBe("\uFEFFLoud\r\nADA\r\nZOÉ\r\n");
  });
});

describe("the rows it reads", () => {
  it("asks what the list asks, all at once and with no count", async () => {
    const url = await boot([PeopleResource]);
    const narrowing =
      "?search=a&filter.name=da&sort=name:desc&filter.trashed=with&page=4&perPage=1";
    await fetch(`${url}/admin/api/people/records${narrowing}`);
    const [listed] = asked;
    asked = [];
    expect(
      (await take(url, `people/actions/ExportAction/export${narrowing}`)).status,
    ).toBe(200);

    expect(asked).toHaveLength(1);
    const [read] = asked;
    expect(read?.take).toBe(4);
    expect(read?.count).toBe(false);
    expect(read?.skip ?? 0).toBe(0);
    for (const part of ["model", "clauses", "search", "sort", "deleted"] as const) {
      expect(read?.[part], part).toEqual(listed?.[part]);
    }
    // Otherwise the loop above compares nothing with nothing.
    expect(listed?.search?.term).toBe("a");
    expect(listed?.clauses).not.toEqual([]);
    expect(listed?.sort).toEqual([{ path: "name", direction: "desc" }]);
    expect(listed?.deleted).toBe("with");
  });

  it("does not lift the mark for somebody who may not see deleted rows", async () => {
    @PanelResource({ model: "Person", slug: "people" })
    class GuardedResource extends Base {
      can: Authorization = { viewDeleted: isAda };
    }
    const url = await boot([GuardedResource]);
    const path = "people/actions/ExportAction/export?filter.trashed=only";
    await take(url, path, "bob");
    await take(url, path, "ada");

    expect(asked.map((one) => one.deleted)).toEqual([undefined, "only"]);
  });

  it("gathers them as the list does", async () => {
    @PanelResource({ model: "Person", slug: "people" })
    class GroupedResource extends Base {
      override table = (): Table =>
        Table.make()
          .columns([TextColumn.make("name"), TextColumn.make("salary").sortable()])
          .groupBy("name")
          .headerActions([ExportAction.make()]);
    }
    const url = await boot([GroupedResource]);
    await take(url, "people/actions/ExportAction/export?sort=salary:desc");

    expect(asked[0]?.sort).toEqual([
      { path: "name", direction: "asc" },
      { path: "salary", direction: "desc" },
    ]);
  });
});

describe("the limit", () => {
  it("lets through exactly as many as it says", async () => {
    held = [1, 2, 3].map((id) => ({ id, name: `P${String(id)}` }));
    const answer = await take(await boot([PeopleResource]));
    expect(answer.status).toBe(200);
    expect((await file(answer)).split("\r\n")).toHaveLength(5);
  });

  it("refuses one more, with the number, and sends no part of it", async () => {
    held = [1, 2, 3, 4].map((id) => ({ id, name: `P${String(id)}` }));
    const answer = await take(await boot([PeopleResource]));
    expect(answer.status).toBe(422);
    expect(answer.headers.get("content-disposition")).toBeNull();
    const said = await answer.text();
    expect(said).toContain("3 rows");
    expect(said).not.toContain("P1");
  });
});

describe("who it answers", () => {
  const refused = async (url: string, path: string, user?: string): Promise<void> => {
    expect((await take(url, path, user)).status, path).toBe(404);
    expect(asked).toEqual([]);
  };

  it("nobody, where the table declares no export under that name", async () => {
    @PanelResource({ model: "Person", slug: "quiet" })
    class QuietResource extends Base {
      override table = (): Table => Table.make().columns([TextColumn.make("name")]);
    }
    @PanelResource({ model: "Person", slug: "bare" })
    class BareResource {
      form(): Schema {
        return Schema.make([TextInput.make("name")]);
      }
    }
    const url = await boot([PeopleResource, QuietResource, BareResource]);
    await refused(url, "quiet/actions/ExportAction/export");
    await refused(url, "bare/actions/ExportAction/export");
    await refused(url, "nothing/actions/ExportAction/export");
    await refused(url, "people/actions/CreateAction/export");
    await refused(url, "people/actions/constructor/export");
  });

  it("nobody the resource, the list or the action refuses", async () => {
    @PanelResource({ model: "Person", slug: "gated" })
    class GatedResource extends Base {
      can: Authorization = { viewAny: isAda };
    }
    @PanelResource({ model: "Person", slug: "scoped" })
    class ScopedResource extends Base {
      can: Authorization = { view: () => true };
    }
    @PanelResource({ model: "Person", slug: "kept" })
    class KeptResource extends Base {
      override table = (): Table =>
        table().headerActions([ExportAction.make().authorize(isAda)]);
    }
    const url = await boot([GatedResource, ScopedResource, KeptResource]);
    await refused(url, "gated/actions/ExportAction/export", "bob");
    await refused(url, "scoped/actions/ExportAction/export", "ada");
    await refused(url, "kept/actions/ExportAction/export", "bob");
    expect((await take(url, "kept/actions/ExportAction/export", "ada")).status).toBe(
      200,
    );
  });

  it("two exports of one table, each by its name", async () => {
    @PanelResource({ model: "Person", slug: "twice" })
    class TwiceResource extends Base {
      override table = (): Table =>
        table().headerActions([
          ExportAction.make(),
          ExportAction.make().name("excel").delimiter(";"),
        ]);
    }
    const url = await boot([TwiceResource]);
    const excel = await take(url, "twice/actions/excel/export", "ada");
    expect(await file(excel)).toContain("Name;Salary");
    const plain = await take(url, "twice/actions/ExportAction/export", "ada");
    expect(await file(plain)).toContain("Name,Salary");
  });

  it("not the route that carries actions out", async () => {
    const url = await boot([PeopleResource]);
    const answer = await fetch(`${url}/admin/api/people/actions/ExportAction`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids: [1] }),
    });
    expect(answer.status).toBe(404);
  });
});
