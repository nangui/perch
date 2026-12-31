/**
 * A column that works its value out, in a panel that has a database.
 *
 * Its name is the author's and not the model's, so whatever reads the columns
 * to know what to ask the database for has to leave it out. Taken for a column
 * of the model it stopped the boot, on the very example the guide gives.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { INestApplication } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { DataAdapter, Ir, ModelMeta, Page, Query, Row } from "@perchjs/core";
import { Schema, Table, TextColumn, TextInput } from "@perchjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PanelAssets } from "./panel-assets.js";
import { PanelModule } from "./panel.module.js";
import { PanelResource } from "./resource.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

const TEAM: ModelMeta = model({
  name: "Team",
  dbName: "Team",
  fields: [key(), scalar("name")],
  labelField: "name",
});

const PERSON: ModelMeta = model({
  name: "Person",
  dbName: "Person",
  fields: [
    key(),
    scalar("firstName"),
    scalar("lastName"),
    scalar("teamId", { type: "Int" }),
  ],
  relations: [
    {
      name: "team",
      type: "one",
      targetModel: "Team",
      relationName: "PersonToTeam",
      foreignKeyFields: ["teamId"],
      referencedFields: ["id"],
      isRequired: true,
      isList: false,
    },
  ],
  labelField: "id",
});

const ROW: Row = {
  id: 1,
  firstName: "Ada",
  lastName: "Lovelace",
  teamId: 3,
  team: { id: 3, name: "Engines" },
};

let asked: Query[] = [];

const never = (): never => {
  throw new Error("not needed here");
};

@Injectable()
class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: [PERSON, TEAM] };
  }
  meta(): ModelMeta {
    return PERSON;
  }
  findMany(query: Query): Promise<Page> {
    asked.push(query);
    return Promise.resolve({ rows: [ROW], total: 1 });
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

function assets(): PanelAssets {
  const directory = mkdtempSync(join(tmpdir(), "perch-computed-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  return {
    directory,
    entries: { "panel.js": "panel-a1b2c3d4.js", "panel.css": "panel-e5f6a7b8.css" },
    chunks: [],
  };
}

let app: INestApplication | undefined;

beforeEach(() => {
  asked = [];
});

afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function boot(...columns: readonly TextColumn[]): Promise<string> {
  class PeopleResource {
    form(): Schema {
      return Schema.make([TextInput.make("firstName")]);
    }
    table(): Table {
      return Table.make().columns(columns);
    }
  }
  PanelResource({ model: "Person", slug: "people" })(PeopleResource);

  const reference = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        resources: [PeopleResource],
        dataAdapter: MemoryAdapter,
        assets: assets(),
      }),
    ],
  }).compile();
  app = reference.createNestApplication();
  app.useLogger(false);
  await app.listen(0, "127.0.0.1");
  return await app.getUrl();
}

const FULL_NAME = TextColumn.make("fullName").value(
  (row) => `${String(row["firstName"])} ${String(row["lastName"])}`,
);

describe("a computed column", () => {
  it("is listed under a name the model does not have", async () => {
    const url = await boot(FULL_NAME);
    const answer = await fetch(`${url}/admin/api/people/records`);

    expect(answer.status).toBe(200);
    expect(((await answer.json()) as Page).rows).toEqual([
      { id: 1, fullName: "Ada Lovelace" },
    ]);
  });

  it("leaves the relations beside it loaded with the rows", async () => {
    // One path the plan cannot follow used to cost it all the others.
    const url = await boot(TextColumn.make("team.name"), FULL_NAME);
    await fetch(`${url}/admin/api/people/records`);

    expect(asked[0]?.include).toEqual({ team: true });
  });

  it("does not take the name of a relation, whose place in the row it would take", async () => {
    // `team.name` beside it would then be read off a string.
    await expect(
      boot(
        TextColumn.make("team.name"),
        TextColumn.make("team").value((row) => String(row["firstName"])),
      ),
    ).rejects.toThrow(/`team`.*relation/s);
  });

  it("still stops the boot where a column that computes nothing is misspelt", async () => {
    await expect(boot(TextColumn.make("fristName"))).rejects.toThrow(/fristName/);
  });
});
