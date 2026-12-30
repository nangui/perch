/**
 * A record that moved while a form was open on it, over HTTP.
 *
 * The rule about one value is `core`'s and tested there. What is here is what a
 * route adds: that nothing is written, that what comes back is a form somebody
 * can save, and that a page can be saved more than once.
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
import { Schema, TextInput, Toggle } from "@perchjs/core";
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
  ],
});

let row: Row;
let reads = 0;
/** Every read after a write fails, which is what a dropped connection does. */
let lost = false;
let written = false;
let fill: ((data: Row) => Row) | undefined;

@Injectable()
class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: [META] };
  }
  meta(): ModelMeta {
    return META;
  }
  findMany(): Promise<{ rows: readonly Row[]; total: number }> {
    return Promise.resolve({ rows: [row], total: 1 });
  }
  findOne(_model: string, id: Id): Promise<Row | null> {
    reads += 1;
    if (lost && written) throw new Error("the connection went");
    return Promise.resolve(id === row["id"] ? { ...row } : null);
  }
  update(_model: string, _id: Id, data: WriteTree): Promise<Row> {
    row = { ...row, ...data.set };
    written = true;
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
      TextInput.make("slug"),
      Toggle.make("live"),
      TextInput.make("address").visible(({ get }) => get("live") === true),
    ]);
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
  row = { id: 1, title: "Title", slug: "title", live: false, address: "here" };
  fill = undefined;
  lost = false;
  written = false;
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

const refusal = (answer: Answer): Page => {
  if (answer.payload === undefined) throw new Error("the save was not refused");
  return answer.payload;
};

describe("a value that moved", () => {
  it("writes nothing the first time and everything the second", async () => {
    const page = await open();
    row = { ...row, title: "Theirs", slug: "theirs" };

    const first = await save(page, { slug: "mine" });

    expect(first.moved).toEqual(["title", "slug"]);
    expect(first.errors).toEqual({
      title:
        "This changed while the form was open, and shows its new value now. " +
        "Look at it before saving again.",
      slug:
        "This changed while the form was open. What you typed is still here, " +
        "and saving again replaces the new value.",
    });
    expect(row).toMatchObject({ title: "Theirs", slug: "theirs" });
    expect(refusal(first).state).toMatchObject({ title: "Theirs", slug: "mine" });

    expect(await save(refusal(first))).not.toHaveProperty("errors");
    expect(row).toMatchObject({ title: "Theirs", slug: "mine" });
  });

  it("is refused again if it moved again", async () => {
    const page = await open();
    row = { ...row, title: "Theirs" };
    const first = await save(page, { title: "Mine" });
    row = { ...row, title: "Theirs again" };

    expect((await save(refusal(first))).moved).toEqual(["title"]);
    expect(row["title"]).toBe("Theirs again");
  });

  it("draws the form as the new value leaves it, and judges what that shows", async () => {
    // A field the new value reveals is one the reader has now to see whole.
    row = { ...row, live: true };
    const page = await open();
    row = { ...row, live: false };
    const hidden = await save(page, { title: "Mine" });
    expect(hidden.moved).toEqual(["live"]);
    expect(refusal(hidden).state).not.toHaveProperty("address");

    // Hidden here by the reader, shown again by somebody else, and moved.
    row = { ...row, live: true, address: "there" };
    const shown = await save({
      ...page,
      state: { ...refusal(hidden).state, address: "here" },
      opened: { rows: {}, marks: { ...refusal(hidden).opened?.marks } },
    });
    expect(shown.moved).toEqual(["live", "address"]);
    expect(refusal(shown).state["address"]).toBe("there");
  });

  it("shows the new value through the hook the page was filled by", async () => {
    const page = await open();
    row = { ...row, title: "Theirs", slug: "secret" };
    fill = (data) => ({ ...data, slug: "***" });

    const refused = await save(page, { slug: "guess" });

    expect(refused.moved).toEqual(["title"]);
    expect(JSON.stringify(refused)).not.toContain("secret");
  });
});

describe("a page that stays open", () => {
  it("can be saved again, on the marks the save answered with", async () => {
    const page = await open();
    const first = await save(page, { title: "Once" });

    const second = await save({ ...page, ...first }, { title: "Twice" });

    expect(second).not.toHaveProperty("errors");
    expect(row["title"]).toBe("Twice");
  });

  it("is told it was saved, even where the row cannot be read back", async () => {
    const page = await open();
    lost = true;

    const answer = await save(page, { title: "Written" });

    expect(answer).not.toHaveProperty("errors");
    expect(row["title"]).toBe("Written");
  });

  it("can be saved after a save that was refused for something else", async () => {
    const page = await open();
    const refused = await save(page, { title: "" });
    expect(refused).not.toHaveProperty("moved");

    expect(await save(page, { title: "Fine" })).not.toHaveProperty("errors");
  });
});

describe("a caller that sends no marks", () => {
  it("is written as it always was, for one read", async () => {
    row = { ...row, title: "Theirs" };
    reads = 0;

    const answer = await save({ state: { title: "Script" } });

    expect(answer).not.toHaveProperty("opened");
    expect(row["title"]).toBe("Script");
    expect(reads).toBe(1);
  });

  it.each([[{ marks: "title" }], [{ marks: ["title"] }], [{ marks: { title: 3 } }]])(
    "or sends %j, which are not marks",
    async (opened) => {
      const answer = await save({
        state: { title: "Script" },
        opened: opened as unknown as OpenedOn,
      });

      expect(answer).not.toHaveProperty("errors");
      expect(row["title"]).toBe("Script");
    },
  );
});
