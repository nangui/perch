/**
 * A stored password, looked for in every answer that opens a form on a row.
 *
 * One test per way in, because each of them copies the row into the form for
 * itself, and a new one that forgot would be a page with a hash in its source.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { DataAdapter, Ir, ModelMeta, Row, WriteTree } from "@perchjs/core";
import { Schema, Table, TextColumn, TextInput, TextInputColumn } from "@perchjs/core";
import { afterEach, describe, expect, it } from "vitest";
import { PanelPage } from "./custom-page.js";
import { PanelModule } from "./panel.module.js";
import { RelationManager } from "./relation-manager.js";
import { PanelResourcePage } from "./resource-page.js";
import { PanelResource } from "./resource.js";
import type { PanelModuleOptions } from "./panel.module.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

const STORED = "$2b$10$stored";

const TEAM: ModelMeta = model({
  name: "Team",
  fields: [key(), scalar("name")],
  relations: [
    {
      name: "users",
      type: "many",
      targetModel: "User",
      relationName: "TeamToUser",
      foreignKeyFields: [],
      referencedFields: [],
      isRequired: false,
      isList: true,
    },
  ],
});

const USER: ModelMeta = model({
  name: "User",
  fields: [
    key(),
    scalar("name"),
    scalar("password"),
    scalar("teamId", { type: "Int" }),
  ],
  relations: [
    {
      name: "team",
      type: "one",
      targetModel: "Team",
      relationName: "TeamToUser",
      foreignKeyFields: ["teamId"],
      referencedFields: ["id"],
      isRequired: true,
      isList: false,
    },
  ],
});

let writes: WriteTree[] = [];
let submitted: unknown[] = [];

@Injectable()
class MemoryAdapter {
  ir(): Ir {
    return { models: [TEAM, USER] };
  }
  meta(name: string): ModelMeta {
    return name === "Team" ? TEAM : USER;
  }
  findOne(name: string): Promise<Row> {
    return Promise.resolve(
      name === "Team"
        ? { id: 1, name: "Core" }
        : { id: 1, name: "Ada", password: STORED, teamId: 1 },
    );
  }
  update(_name: string, _id: unknown, data: WriteTree): Promise<Row> {
    writes.push(data);
    return Promise.resolve({ id: 1 });
  }
  transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    return fn(this);
  }
}

const userForm = (): Schema =>
  Schema.make([
    TextInput.make("name").live(),
    TextInput.make("password").password().required(),
  ]);

@PanelResourcePage({ path: "secret", label: "Change password" })
class SecretPage {
  schema(): Schema {
    return userForm();
  }
  submit(_record: Row, data: unknown): void {
    submitted.push(data);
  }
}

@PanelResource({ model: "User", slug: "users", pages: [SecretPage] })
class UserResource {
  form(): Schema {
    return userForm();
  }
  mutateFormDataBeforeFill(row: Row): Row {
    // What a hook that adds one thing looks like: the row, spread.
    return { ...row, extra: true };
  }
  mutateFormDataBeforeSave(data: Record<string, unknown>): Record<string, unknown> {
    return "password" in data
      ? { ...data, password: `hashed:${String(data["password"])}` }
      : data;
  }
}

@PanelResource({ model: "Team", slug: "teams" })
class TeamResource {
  form(): Schema {
    return Schema.make([TextInput.make("name")]);
  }
  relations(): readonly RelationManager[] {
    return [
      RelationManager.make("users")
        .table((table) => table.columns([TextColumn.make("name")]))
        .form((schema) =>
          schema.schema([
            TextInput.make("name").live(),
            TextInput.make("password").password().required(),
          ]),
        ),
    ];
  }
}

@PanelPage({ path: "mail" })
class MailPage {
  state(): Record<string, unknown> {
    return { name: "smtp", password: STORED };
  }
  schema(): Schema {
    return userForm();
  }
  submit(data: unknown): void {
    submitted.push(data);
  }
}

let app: INestApplication | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
  writes = [];
  submitted = [];
});

async function serve(
  resources: PanelModuleOptions["resources"] = [UserResource, TeamResource],
): Promise<string> {
  const directory = mkdtempSync(join(tmpdir(), "perch-password-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  const moduleRef = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        resources,
        pages: [MailPage],
        dataAdapter: MemoryAdapter as unknown as new () => DataAdapter,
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
  return `${await app.getUrl()}/admin`;
}

async function send(
  url: string,
  method: "POST" | "PATCH",
  body: unknown,
): Promise<{ status: number; text: string }> {
  const answer = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: answer.status, text: await answer.text() };
}

describe("a form opened on a row", () => {
  it.each([
    ["the Edit page", "/users/1/edit"],
    ["a page under the record", "/users/1/secret"],
    ["a page of its own", "/mail"],
  ])("does not carry the stored password: %s", async (_name, path) => {
    const url = await serve();

    const page = await fetch(`${url}${path}`);
    const html = await page.text();

    expect(page.status).toBe(200);
    // The form is there, and the one value that should not be is not.
    expect(html).toContain("password");
    expect(html).not.toContain(STORED);
  });

  it("does not carry it in a relation manager's form", async () => {
    const url = await serve();

    const { status, text } = await send(
      `${url}/api/teams/1/relations/users/form`,
      "POST",
      { childId: 1 },
    );

    expect(status).toBe(200);
    expect(text).toContain("Ada");
    expect(text).not.toContain(STORED);
  });
});

describe("a round trip while somebody is typing one", () => {
  it.each([
    ["the resource's form", "/api/users/state"],
    ["a manager's form", "/api/teams/1/relations/users/state"],
    ["a page under the record", "/api/users/1/page/secret/state"],
    ["a page of its own", "/api/page/mail/state"],
  ])("gives back what they typed: %s", async (_name, path) => {
    const url = await serve();

    const { status, text } = await send(`${url}${path}`, "POST", {
      state: { name: "B", password: "typed-just-now" },
      dirtyPath: "name",
      operation: "edit",
      id: 1,
    });

    expect(status).toBe(200);
    const { state } = JSON.parse(text) as { state: Record<string, unknown> };
    expect(state["password"]).toBe("typed-just-now");
  });
});

describe("saving", () => {
  it("writes no password when none was typed", async () => {
    const url = await serve();

    const { text } = await send(`${url}/api/users/1`, "PATCH", {
      state: { name: "B" },
    });

    expect(JSON.parse(text)).not.toHaveProperty("errors");
    expect(writes).toEqual([{ set: { name: "B" } }]);
  });

  it("hands the hook the one that was", async () => {
    const url = await serve();

    await send(`${url}/api/users/1`, "PATCH", {
      state: { name: "B", password: "typed" },
    });

    expect(writes).toEqual([{ set: { name: "B", password: "hashed:typed" } }]);
  });

  it("does not let a page asking for a new one be answered with nothing", async () => {
    const url = await serve();

    const { text } = await send(`${url}/api/users/1/page/secret`, "POST", {
      state: { name: "B" },
    });

    expect(JSON.parse(text)).toMatchObject({
      errors: { password: "This field is required." },
    });
    expect(submitted).toEqual([]);
  });
});

describe("a cell over one", () => {
  it("stops the boot, since a cell shows what the row holds", async () => {
    @PanelResource({ model: "User", slug: "users" })
    class CellResource {
      form(): Schema {
        return userForm();
      }
      table(): Table {
        return Table.make().columns([TextInputColumn.make("password")]);
      }
    }

    await expect(serve([CellResource])).rejects.toThrow(
      /`password` offers a control in the table over a password/,
    );
  });
});
