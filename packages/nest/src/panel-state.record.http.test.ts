/**
 * A form on a record, whose browser cannot send every value it shows.
 *
 * A field that was hidden a moment ago was never given to it, and what it says
 * of a locked one is refused. Both arrive as an absence, which is not a blank.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { INestApplication } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type {
  DataAdapter,
  FieldErrors,
  Id,
  Ir,
  ModelMeta,
  OpenedOn,
  Row,
  Schema as SchemaTree,
  WriteTree,
} from "@perchjs/core";
import {
  TextInputColumn,
  Repeater,
  Schema,
  Table,
  TextInput,
  Toggle,
} from "@perchjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PanelAssets } from "./panel-assets.js";
import { PanelModule } from "./panel.module.js";
import { PanelResource } from "./resource.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

const META = model({
  fields: [
    key(),
    scalar("title"),
    scalar("slug"),
    scalar("live", { type: "Boolean" }),
    scalar("address"),
    scalar("motto"),
    scalar("status"),
  ],
  relations: [
    {
      name: "notes",
      type: "many",
      targetModel: "Note",
      relationName: "NoteToPost",
      foreignKeyFields: [],
      referencedFields: [],
      isRequired: false,
      isList: true,
    },
  ],
});

const NOTE = model({
  name: "Note",
  dbName: "Note",
  fields: [key(), scalar("body"), scalar("postId", { type: "Int" })],
  labelField: "body",
  relations: [
    {
      name: "post",
      type: "one",
      targetModel: "Post",
      relationName: "NoteToPost",
      foreignKeyFields: ["postId"],
      referencedFields: ["id"],
      isRequired: true,
      isList: false,
    },
  ],
});

let row: Row;
let written: WriteTree | undefined;
let fill: ((data: Row) => Row) | undefined;

@Injectable()
class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: [META, NOTE] };
  }
  meta(name: string): ModelMeta {
    return name === "Note" ? NOTE : META;
  }
  findMany(): Promise<{ rows: readonly Row[]; total: number }> {
    return Promise.resolve({ rows: [row], total: 1 });
  }
  findOne(_model: string, id: Id): Promise<Row | null> {
    return Promise.resolve(id === row["id"] ? { ...row } : null);
  }
  update(_model: string, _id: Id, data: WriteTree): Promise<Row> {
    row = { ...row, ...data.set };
    written = data;
    return Promise.resolve(row);
  }
  create(): Promise<Row> {
    throw new Error("not needed here");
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
  form(): SchemaTree {
    return Schema.make([
      TextInput.make("title").required(),
      TextInput.make("slug").disabled().required(),
      Toggle.make("live").live(),
      TextInput.make("address")
        .required()
        .visible(({ get }) => get("live") === true),
      TextInput.make("motto").visible(({ get }) => get("slug") === "title"),
      TextInput.make("status")
        .default("draft")
        .visible(({ get }) => get("live") === true),
      Repeater.make("notes")
        .relationship("notes")
        .schema([TextInput.make("body")])
        .visible(({ get }) => get("live") === true),
    ]);
  }
  table(): Table {
    return Table.make().columns([TextInputColumn.make("motto")]);
  }
  mutateFormDataBeforeFill(data: Row): Row {
    return fill === undefined ? data : fill(data);
  }
}

function assets(): PanelAssets {
  const directory = mkdtempSync(join(tmpdir(), "perch-moved-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  return {
    directory,
    entries: { "panel.js": "panel-a1b2c3d4.js", "panel.css": "panel-e5f6a7b8.css" },
    chunks: [],
  };
}

interface Page {
  readonly state: Record<string, unknown>;
  readonly errors?: FieldErrors;
  readonly opened?: OpenedOn;
}
interface Answer {
  readonly errors?: FieldErrors;
  readonly moved?: readonly string[];
  readonly payload?: Page;
  readonly opened?: OpenedOn;
}

let app: INestApplication;
let url: string;

beforeEach(async () => {
  row = {
    id: 1,
    title: "Title",
    slug: "title",
    live: false,
    address: "here",
    motto: "Onwards",
    status: "published",
    notes: [
      { id: 7, body: "first" },
      { id: 8, body: "second" },
    ],
  };
  fill = undefined;
  written = undefined;
  const moduleRef = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        resources: [PostResource],
        dataAdapter: MemoryAdapter,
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

async function open(): Promise<Page> {
  const html = await (await fetch(`${url}/admin/posts/1/edit`)).text();
  const held = /data-payload="([^"]*)"/.exec(html)?.[1] ?? "{}";
  return JSON.parse(held.replaceAll("&quot;", '"')) as Page;
}

async function save(page: Page, change: Record<string, unknown> = {}): Promise<Answer> {
  const response = await fetch(`${url}/admin/api/posts/1`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...page, state: { ...page.state, ...change } }),
  });
  expect(response.status).toBe(200);
  return (await response.json()) as Answer;
}

/** One round trip, answered the way the panel's own client takes it. */
async function type(page: Page, change: Record<string, unknown>): Promise<Page> {
  const response = await fetch(`${url}/admin/api/posts/state`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      state: { ...page.state, ...change },
      dirtyPath: Object.keys(change)[0],
      operation: "edit",
      id: 1,
    }),
  });
  expect(response.status).toBe(200);
  const next = (await response.json()) as Page;
  return {
    ...next,
    opened: {
      rows: { ...page.opened?.rows, ...next.opened?.rows },
      marks: { ...page.opened?.marks, ...next.opened?.marks },
    },
  };
}

describe("a field that was hidden when the form opened", () => {
  it("shows what the record holds, and can be saved", async () => {
    const shown = await type(await open(), { live: true });

    expect(shown.state["address"]).toBe("here");
    expect(shown.errors).toEqual({});
    expect((await save(shown)).errors).toBeUndefined();
    expect(row).toMatchObject({ live: true, address: "here" });
  });

  it("stays blank once somebody has blanked it", async () => {
    const shown = await type(await open(), { live: true });

    const cleared = await type(shown, { address: "" });

    expect(cleared.state["address"]).toBe("");
    expect((await save(cleared)).errors).toEqual({
      address: "This field is required.",
    });
  });

  it("shows it through the hook the page was filled by", async () => {
    fill = (data) => ({ ...data, address: "HERE", status: "Published" });

    const shown = await type(await open(), { live: true });

    expect(shown.state).toMatchObject({ address: "HERE", status: "Published" });
  });

  it("is compared from the moment it was shown", async () => {
    const shown = await type(await open(), { live: true });
    row = { ...row, address: "there" };

    const answer = await save(shown, { address: "mine" });

    expect(answer.moved).toEqual(["address"]);
    expect(row["address"]).toBe("there");
  });

  it("deletes a row removed from a repeater that was hidden too", async () => {
    const shown = await type(await open(), { live: true });
    expect(shown.state["notes"]).toEqual(["7", "8"]);

    await save(shown, { notes: ["8"] });

    expect(written?.relations?.["notes"]).toMatchObject({ delete: [7] });
  });
});

describe("a field nobody can type in", () => {
  it("keeps showing its value, and what depends on it, after a round trip", async () => {
    const page = await type(await open(), { title: "New" });

    expect(page.state).toMatchObject({ slug: "title", motto: "Onwards" });
    expect(page.errors).toEqual({});
  });

  it("does not refuse the save, and is not written by it", async () => {
    const answer = await save(await open(), { title: "New", motto: "Upwards" });

    expect(answer.errors).toBeUndefined();
    expect(row).toMatchObject({ title: "New", motto: "Upwards", slug: "title" });
    expect(written?.set).not.toHaveProperty("slug");
  });

  it("takes nothing a browser says of it", async () => {
    const page = await open();

    // `motto` is there for as long as the slug says "title", and only the
    // record gets to say so.
    const answer = await type(page, { slug: "forged" });

    expect(answer.state).toMatchObject({ slug: "title", motto: "Onwards" });
  });

  it("lets a cell be written that depends on it", async () => {
    const response = await fetch(`${url}/admin/api/posts/1/cell`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: "motto", value: "Upwards" }),
    });

    expect(await response.json()).toEqual({ value: "Upwards" });
    expect(written?.set).toEqual({ motto: "Upwards" });
  });
});

describe("a create", () => {
  it("gives a field its default when it appears", async () => {
    const response = await fetch(`${url}/admin/api/posts/state`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        state: { title: "New", live: true },
        dirtyPath: "live",
        operation: "create",
      }),
    });

    expect(((await response.json()) as Page).state["status"]).toBe("draft");
  });
});
