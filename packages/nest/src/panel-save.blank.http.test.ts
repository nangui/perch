/**
 * A field left empty over a column that takes nothing empty.
 *
 * The form did not say `.required()`, and the column does. The write fails
 * either way; what this holds is that the reader is told which field, and that
 * an application filling the value in itself is never stopped from doing so.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { DataAdapter, Id, Ir, ModelMeta, Row, WriteTree } from "@perchjs/core";
import {
  DateTimePicker,
  Repeater,
  Schema,
  Select,
  SelectColumn,
  Table,
  TextColumn,
  TextInput,
} from "@perchjs/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PanelModule } from "./panel.module.js";
import { RelationManager } from "./relation-manager.js";
import { PanelResource } from "./resource.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

type Relation = ModelMeta["relations"][number];
const relation = (name: string, targetModel: string, fk?: string): Relation => ({
  name,
  type: fk === undefined ? "many" : "one",
  targetModel,
  relationName: [name, targetModel].join("To"),
  foreignKeyFields: fk === undefined ? [] : [fk],
  referencedFields: fk === undefined ? [] : ["id"],
  isRequired: fk !== undefined,
  isList: fk === undefined,
});

const MODELS: readonly ModelMeta[] = [
  model({
    name: "Post",
    fields: [
      key(),
      scalar("title"),
      scalar("status", { hasDefault: true }),
      scalar("count", { type: "Int", hasDefault: true }),
      scalar("note", { isRequired: false }),
      scalar("teamId", { type: "Int", isRequired: false }),
    ],
    relations: [
      { ...relation("lines", "Line"), relationName: "LineToPost" },
      relation("team", "Team", "teamId"),
    ],
  }),
  model({
    name: "Line",
    fields: [key(), scalar("label"), scalar("postId", { type: "Int" })],
    relations: [{ ...relation("post", "Post", "postId"), relationName: "LineToPost" }],
  }),
  model({ name: "Team", fields: [key(), scalar("name"), scalar("code")] }),
  model({
    name: "Event",
    fields: [
      key(),
      scalar("startsAt", { type: "DateTime" }),
      scalar("endsAt", { type: "DateTime", isRequired: false }),
    ],
  }),
];
const meta = (name: string): ModelMeta => {
  const found = MODELS.find((one) => one.name === name);
  if (found === undefined) throw new Error(name);
  return found;
};

const HELD: Row = {
  id: 1,
  title: "Held",
  status: "draft",
  count: 3,
  note: "n",
  teamId: null,
  lines: [{ id: 5, label: "five", postId: 1 }],
};

let writes: { model: string; data: WriteTree }[] = [];

/** Refuses what Prisma refuses, in the way Prisma does: by throwing. */
function strict(name: string, data: WriteTree, fresh: boolean): void {
  for (const column of meta(name).fields) {
    const value = data.set?.[column.name];
    const missing = value === undefined && fresh && !column.hasDefault;
    const given = Object.hasOwn(data.set ?? {}, column.name) && value === null;
    if (column.name !== "postId" && column.isRequired && (missing || given)) {
      throw new Error(`Argument \`${column.name}\` must not be null.`);
    }
  }
  for (const write of Object.values(data.relations ?? {})) {
    for (const one of write.create ?? []) strict("Line", one, true);
    for (const one of write.update ?? []) strict("Line", one.data, false);
  }
}

class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: MODELS };
  }
  meta = meta;
  findMany(query: { model: string }): Promise<{ rows: readonly Row[]; total: number }> {
    const rows = query.model === "Line" ? (HELD["lines"] as Row[]) : [];
    return Promise.resolve({ rows, total: rows.length });
  }
  findOne(name: string, id: Id): Promise<Row | null> {
    if (name === "Line") {
      return Promise.resolve({ id, label: "five", postId: 1, post: { id: 1 } });
    }
    return Promise.resolve(id === 1 ? HELD : null);
  }
  create(name: string, data: WriteTree): Promise<Row> {
    strict(name, data, true);
    writes.push({ model: name, data });
    return Promise.resolve({ id: 9, ...data.set });
  }
  update(name: string, id: Id, data: WriteTree): Promise<Row> {
    strict(name, data, false);
    writes.push({ model: name, data });
    return Promise.resolve({ ...HELD, id, ...data.set });
  }
  transaction<T>(fn: (tx: DataAdapter) => Promise<T>): Promise<T> {
    return fn(this);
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
}

const form = (): Schema =>
  Schema.make([
    TextInput.make("title"),
    Select.make("status").options({ draft: "Draft", live: "Live" }),
    TextInput.make("count").numeric(),
    TextInput.make("note"),
    Repeater.make("lines").schema([TextInput.make("label")]),
  ]);

@PanelResource({ model: "Post", slug: "posts" })
class PostResource {
  form(): Schema {
    return form();
  }
  table(): Table {
    return Table.make().columns([SelectColumn.make("status")]);
  }
  relations(): readonly RelationManager[] {
    return [
      RelationManager.make("lines")
        .table((table) => table.columns([TextColumn.make("label")]))
        .form((schema) => schema.schema([TextInput.make("label")])),
    ];
  }
}

/** Fills in what nobody answered, on its way to the column. */
@PanelResource({ model: "Post", slug: "filled" })
class FilledResource {
  form(): Schema {
    return form();
  }
  mutateFormDataBeforeCreate(data: Record<string, unknown>): Record<string, unknown> {
    return { ...data, title: data["title"] ?? "Untitled" };
  }
  mutateFormDataBeforeSave(data: Record<string, unknown>): Record<string, unknown> {
    return { ...data, status: data["status"] ?? "draft" };
  }
}

/** Writes through a service of its own, which knows what it may be given. */
@PanelResource({ model: "Post", slug: "handled" })
class HandledResource {
  form(): Schema {
    return form();
  }
  handleRecordCreation(): Row {
    return { id: 12 };
  }
  handleRecordUpdate(): Row {
    return { id: 1 };
  }
}

@PanelResource({ model: "Post", slug: "worded" })
class WordedResource {
  form(): Schema {
    return Schema.make([
      TextInput.make("title")
        .required(({ get }) => get("note") === "strict")
        .validationMessages({ required: "Give it a title." }),
      TextInput.make("note"),
      Select.make("teamId")
        .relationship("team")
        .createOptionForm(
          Schema.make([TextInput.make("name"), TextInput.make("code")]),
        ),
    ]);
  }
}

@PanelResource({ model: "Team", slug: "teams" })
class TeamResource {
  form(): Schema {
    return Schema.make([TextInput.make("name"), TextInput.make("code")]);
  }
}

@PanelResource({ model: "Event", slug: "events" })
class EventResource {
  form(): Schema {
    return Schema.make([
      DateTimePicker.make("startsAt"),
      DateTimePicker.make("endsAt").timezone("Europe/Paris"),
    ]);
  }
}

let app: INestApplication;
let url: string;
beforeAll(async () => {
  const directory = mkdtempSync(join(tmpdir(), "perch-blank-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  const moduleRef = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        resources: [
          PostResource,
          FilledResource,
          HandledResource,
          EventResource,
          WordedResource,
          TeamResource,
        ],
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
afterAll(() => app.close());
beforeEach(() => {
  writes = [];
});

async function send(
  path: string,
  method: string,
  body: unknown,
): Promise<{ status: number; errors?: unknown; [name: string]: unknown }> {
  const answer = await fetch(`${url}/admin/api/${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: answer.status, ...((await answer.json()) as object) };
}
const REQUIRED = "This field is required.";

describe("a field left empty over a column that needs something", () => {
  it("is an error on the field when a record is changed", async () => {
    const answer = await send("posts/1", "PATCH", {
      state: { title: "T", status: null, count: "" },
    });

    expect(answer.errors).toEqual({ status: REQUIRED, count: REQUIRED });
    // With the form to draw it in, as every other refusal has.
    expect(answer["payload"]).toMatchObject({ errors: { status: REQUIRED } });
    expect(writes).toEqual([]);
  });

  it("is one when a record is created, and nobody answered at all", async () => {
    const answer = await send("posts", "POST", { state: { note: "only this" } });

    // And not `status` nor `count`, which the database fills in.
    expect(answer.errors).toEqual({ title: REQUIRED });
    expect(writes).toEqual([]);
  });

  it("is none where the column takes nothing", async () => {
    const answer = await send("posts/1", "PATCH", { state: { note: null } });

    expect(answer.status).toBe(200);
    expect(answer.errors).toBeUndefined();
    expect(writes).toHaveLength(1);
  });

  it("is one where a date was cleared, and only if the column needs it", async () => {
    const needed = await send("events/1", "PATCH", {
      state: { startsAt: "", endsAt: "" },
    });
    expect(needed.errors).toEqual({ startsAt: REQUIRED });
    expect(writes).toEqual([]);

    const saved = await send("events/1", "PATCH", {
      state: { startsAt: "2026-12-24T18:30", endsAt: "" },
    });
    expect(saved.errors).toBeUndefined();
    expect(writes[0]?.data.set).toMatchObject({ endsAt: null });
  });

  it("is said on the row it is in", async () => {
    const answer = await send("posts/1", "PATCH", {
      state: { lines: ["5", "new"], "lines.5.label": null, "lines.new.label": null },
      opened: { rows: { lines: ["5"] }, marks: {} },
    });

    expect(answer.errors).toEqual({
      "lines.5.label": REQUIRED,
      "lines.new.label": REQUIRED,
    });
  });

  it("is nothing in a row somebody added and never filled in", async () => {
    const answer = await send("posts/1", "PATCH", {
      state: { lines: ["5", "new"], "lines.5.label": "five" },
      opened: { rows: { lines: ["5"] }, marks: {} },
    });

    expect(answer.errors).toBeUndefined();
    expect(writes).toHaveLength(1);
  });

  it("is said in the application's words where it has some", async () => {
    const answer = await send("worded", "POST", { state: { note: "n" } });
    expect(answer.errors).toEqual({ title: "Give it a title." });
  });

  it("is said by a cell of the table, which keeps what it showed", async () => {
    const answer = await send("posts/1/cell", "PATCH", { path: "status", value: null });

    expect(answer).toMatchObject({
      value: "draft",
      notification: { title: REQUIRED, tone: "danger" },
    });
    expect(writes).toEqual([]);
  });

  it("is one in a relation manager's form", async () => {
    const added = await send("posts/1/relations/lines", "POST", { state: {} });
    const changed = await send("posts/1/relations/lines/5", "PATCH", {
      state: { label: null },
    });

    // And not `postId`, which the address decides.
    expect(added.errors).toEqual({ label: REQUIRED });
    expect(changed.errors).toEqual({ label: REQUIRED });
  });

  it("is one in the dialog that creates a choice", async () => {
    const answer = await send("worded/options/create", "POST", {
      path: "teamId",
      operation: "create",
      state: {},
      data: { name: "Ferriers" },
    });

    expect(answer.errors).toEqual({ code: REQUIRED });
    expect(writes).toEqual([]);
  });
});

describe("an application that fills it in itself", () => {
  it("is asked first, on a create and on a change", async () => {
    const created = await send("filled", "POST", { state: {} });
    const changed = await send("filled/1", "PATCH", { state: { status: null } });

    expect([created.errors, changed.errors]).toEqual([undefined, undefined]);
    expect(writes.map((one) => one.data.set)).toEqual([
      expect.objectContaining({ title: "Untitled" }),
      expect.objectContaining({ status: "draft" }),
    ]);
  });

  it("still hears of what it did not fill", async () => {
    const answer = await send("filled/1", "PATCH", {
      state: { title: null, status: null },
    });
    expect(answer.errors).toEqual({ title: REQUIRED });
  });

  it("is left alone where it writes the record too", async () => {
    const created = await send("handled", "POST", { state: {} });
    const changed = await send("handled/1", "PATCH", { state: { title: null } });

    expect([created.status, changed.status]).toEqual([200, 200]);
    expect([created.errors, changed.errors]).toEqual([undefined, undefined]);
  });
});
