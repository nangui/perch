/**
 * A search is "contains these letters", and only text can be asked that.
 *
 * Said of a number, a date or an enum it reaches the database as a question it
 * refuses, so the list worked until somebody typed in its box, and the search
 * over the whole panel said it could not be done. Read at boot instead, where
 * the line at fault can be named.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Injectable } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { DataAdapter, Ir, ModelMeta } from "@perchjs/core";
import { Schema, Table, TextColumn, TextInput } from "@perchjs/core";
import { describe, expect, it } from "vitest";
import type { PanelAssets } from "./panel-assets.js";
import { PanelModule } from "./panel.module.js";
import { RelationManager } from "./relation-manager.js";
import { PanelResource } from "./resource.js";
import { key, model, scalar } from "./__fixtures__/ir.js";

const TEAM: ModelMeta = model({
  name: "Team",
  dbName: "Team",
  fields: [key(), scalar("name"), scalar("founded", { type: "Int" })],
  relations: [
    {
      name: "people",
      type: "many",
      targetModel: "Person",
      relationName: "PersonToTeam",
      foreignKeyFields: [],
      referencedFields: [],
      isRequired: true,
      isList: true,
    },
  ],
  labelField: "name",
});

const PERSON: ModelMeta = model({
  name: "Person",
  dbName: "Person",
  fields: [
    key(),
    scalar("name"),
    scalar("age", { type: "Int" }),
    scalar("bornAt", { type: "DateTime" }),
    // How the reader of a Prisma schema hands an enum over: a string by type.
    scalar("rank", { kind: "enum", enumValues: ["junior", "senior"] }),
    scalar("tags", { isList: true }),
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
  labelField: "name",
});

const never = (): never => {
  throw new Error("not needed here");
};

@Injectable()
class MemoryAdapter implements DataAdapter {
  ir(): Ir {
    return { models: [PERSON, TEAM] };
  }
  meta(name: string): ModelMeta {
    return name === "Team" ? TEAM : PERSON;
  }
  findMany = never;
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
  const directory = mkdtempSync(join(tmpdir(), "perch-searchable-"));
  writeFileSync(join(directory, "panel-a1b2c3d4.js"), "");
  writeFileSync(join(directory, "panel-e5f6a7b8.css"), "");
  return {
    directory,
    entries: { "panel.js": "panel-a1b2c3d4.js", "panel.css": "panel-e5f6a7b8.css" },
    chunks: [],
  };
}

async function boot(resource: new () => PanelResource): Promise<void> {
  const reference = await Test.createTestingModule({
    imports: [
      PanelModule.forRoot({
        path: "/admin",
        resources: [resource],
        dataAdapter: MemoryAdapter,
        assets: assets(),
      }),
    ],
  }).compile();
  await reference.init();
  await reference.close();
}

const people = (path: string): Promise<void> => {
  @PanelResource({ model: "Person", slug: "people" })
  class PeopleResource {
    form(): Schema {
      return Schema.make([TextInput.make("name")]);
    }
    table(): Table {
      return Table.make().columns([TextColumn.make(path).searchable()]);
    }
  }
  return boot(PeopleResource);
};

describe("a searchable column", () => {
  it.each([
    ["age", /`age`.*searchable.*`Int`/s],
    ["bornAt", /`bornAt`.*searchable.*`DateTime`/s],
    ["rank", /`rank`.*searchable.*enum/s],
    ["tags", /`tags`.*searchable.*list/s],
    ["team.founded", /`team\.founded`.*searchable.*`Int`/s],
  ])("stops the boot on `%s`, which is not text", async (path, said) => {
    await expect(people(path)).rejects.toThrow(said);
  });

  it.each(["name", "team.name"])("is fine on `%s`, which is", async (path) => {
    await expect(people(path)).resolves.toBeUndefined();
  });

  it("is held to it in a relation's own table as well", async () => {
    @PanelResource({ model: "Team", slug: "teams" })
    class TeamsResource {
      form(): Schema {
        return Schema.make([TextInput.make("name")]);
      }
      relations(): readonly RelationManager[] {
        return [
          RelationManager.make("people").table((table) =>
            table.columns([TextColumn.make("age").searchable()]),
          ),
        ];
      }
    }

    await expect(boot(TeamsResource)).rejects.toThrow(/`age`.*searchable.*`Int`/s);
  });
});
