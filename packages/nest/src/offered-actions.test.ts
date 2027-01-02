/**
 * Which buttons a list draws for the reader looking at it.
 *
 * None of this protects anything: the route asks again when a button is
 * pressed, and its own tests say so. This is about not drawing what the route
 * is going to refuse.
 */
import { describe, expect, it } from "vitest";
import type { ActionNode, DataAdapter, Ir, ModelMeta, Row } from "@perchjs/core";
import {
  ActionGroup,
  CreateAction,
  DeleteAction,
  EditAction,
  ExportAction,
  ForceDeleteAction,
  ReplicateAction,
  RestoreAction,
  Schema,
  Table,
  TextColumn,
  TextInput,
  ViewAction,
} from "@perchjs/core";
import type { Authorization } from "./authorization.js";
import type { RecordsResponse } from "./records.js";
import { listRecords } from "./records.js";
import { model } from "./__fixtures__/ir.js";

const POST = model({});

const ROWS: Row[] = [
  { id: 1, title: "Ada", authorId: 7 },
  { id: 2, title: "Grace", authorId: 8 },
  { id: 3, title: "Katherine", authorId: 7 },
];

const unused = () => Promise.reject(new Error("not needed here"));
const adapter: DataAdapter = {
  ir: (): Ir => ({ models: [POST] }),
  meta: (): ModelMeta => POST,
  findMany: () => Promise.resolve({ rows: ROWS, total: ROWS.length }),
  findOne: () => Promise.resolve(null),
  create: unused,
  update: unused,
  delete: unused,
  forceDelete: unused,
  restore: unused,
  attach: unused,
  detach: unused,
  aggregate: unused,
  groupBy: unused,
  transaction: <T>(fn: (tx: DataAdapter) => Promise<T>) => fn(adapter),
};

const remove = DeleteAction.make();
const TABLE = Table.make()
  .columns([TextColumn.make("title")])
  .actions([
    EditAction.make(),
    ViewAction.make(),
    remove,
    ActionGroup.make([
      ReplicateAction.make(),
      RestoreAction.make(),
      ForceDeleteAction.make(),
    ]),
  ])
  .headerActions([CreateAction.make(), ExportAction.make()])
  .bulkActions([remove]);

const list = (
  can?: Authorization,
  table = TABLE,
  data: DataAdapter = adapter,
): Promise<RecordsResponse> =>
  listRecords(
    data,
    {
      metadata: {
        model: "Post",
        slug: "posts",
        label: "Post",
        pages: [],
        pluralLabel: "Posts",
      },
      instance: {
        ...(can === undefined ? {} : { can }),
        form: () => Schema.make([TextInput.make("title")]),
        table: () => table,
      },
    },
    {},
    { id: 7 },
    "/admin",
  );

const names = (nodes: readonly ActionNode[]): string[] =>
  nodes.flatMap((one) =>
    one.children === undefined ? [one.type] : names(one.children),
  );

describe("a button the policies refuse this reader", () => {
  it("is drawn where no policy says otherwise", async () => {
    const { columns, locked } = await list();

    expect(names(columns.actions)).toEqual([
      "EditAction",
      "ViewAction",
      "DeleteAction",
      "ReplicateAction",
      "RestoreAction",
      "ForceDeleteAction",
    ]);
    expect(names(columns.headerActions)).toEqual(["CreateAction", "ExportAction"]);
    expect(names(columns.bulkActions)).toEqual(["DeleteAction"]);
    expect(locked).toBeUndefined();
  });

  it("is gone from above the table, and a copy with it", async () => {
    const { columns } = await list({ create: () => false });

    expect(names(columns.headerActions)).toEqual(["ExportAction"]);
    expect(names(columns.actions)).not.toContain("ReplicateAction");
  });

  it("is gone from the rows and from a selection alike", async () => {
    const { columns } = await list({ delete: () => false });

    expect(names(columns.actions)).not.toContain("DeleteAction");
    expect(columns.bulkActions).toEqual([]);
    // Its own policy each: hiding a row, bringing it back, destroying it.
    expect(names(columns.actions)).toContain("ForceDeleteAction");
  });

  it("takes its group along once nothing is left in it", async () => {
    const no = (): boolean => false;
    const { columns } = await list({ create: no, restore: no, forceDelete: no });

    expect(columns.actions.map((one) => one.type)).toEqual([
      "EditAction",
      "ViewAction",
      "DeleteAction",
    ]);
  });
});

describe("a button whose policy turns on the row", () => {
  const mine: Authorization = {
    update: (user, record) =>
      (record as { authorId: number }).authorId === (user as { id: number }).id,
  };

  it("says which rows it is not for", async () => {
    const { columns, locked } = await list(mine);

    expect(locked).toEqual([2]);
    expect(
      columns.actions.filter((one) => one.changes === true).map((one) => one.type),
    ).toEqual(["EditAction"]);
  });

  it("asks about no row where no button turns on one", async () => {
    let asked = 0;
    const can: Authorization = {
      update: () => {
        asked += 1;
        return false;
      },
    };

    const { locked } = await list(
      can,
      Table.make()
        .columns([TextColumn.make("title")])
        .actions([DeleteAction.make()]),
    );

    expect(asked).toBe(0);
    expect(locked).toBeUndefined();
  });

  it("asks who may reach the resource no more often for more rows", async () => {
    let asked = 0;
    const counting = async (rows: number): Promise<number> => {
      asked = 0;
      const was = ROWS.splice(rows);
      await list({
        ...mine,
        viewAny: () => {
          asked += 1;
          return true;
        },
      });
      ROWS.push(...was);
      return asked;
    };

    expect(await counting(1)).toBe(await counting(3));
  });
});

describe("a policy that cannot be asked while drawing", () => {
  // It reads something this row was not loaded with, or a user nobody signed
  // in. The list used to open, so it still does, and the press is where the
  // mistake is heard.
  it("leaves the page and its button as they were", async () => {
    const broken = (): boolean => {
      throw new TypeError("Cannot read properties of undefined");
    };
    const { columns, locked } = await list({ create: broken, update: broken });

    expect(names(columns.headerActions)).toContain("CreateAction");
    expect(names(columns.actions)).toContain("EditAction");
    expect(locked).toBeUndefined();
  });
});

describe("the guard an action carries of its own", () => {
  // Somebody may write down there who did what. Asked while drawing, it would
  // write down everybody who opened the page.
  it("is not asked to draw a button", async () => {
    let asked = 0;
    const guard = (): boolean => {
      asked += 1;
      return false;
    };
    const { columns } = await list(
      undefined,
      Table.make()
        .columns([TextColumn.make("title")])
        .actions([DeleteAction.make().authorize(guard)])
        .headerActions([ExportAction.make().authorize(guard)]),
    );

    expect(asked).toBe(0);
    expect(names(columns.headerActions)).toEqual(["ExportAction"]);
  });
});

describe("a button whose work nothing brings back", () => {
  const finals = (nodes: readonly ActionNode[]): readonly string[] =>
    nodes.flatMap((one) => [
      ...(one.final === true ? [one.type] : []),
      ...finals(one.children ?? []),
    ]);

  it("is every delete, where the model keeps nothing", async () => {
    const { columns } = await list();

    expect(finals(columns.actions)).toEqual(["DeleteAction", "ForceDeleteAction"]);
    expect(finals(columns.bulkActions)).toEqual(["DeleteAction"]);
  });

  it("is only the permanent one, where a delete is a mark", async () => {
    const kept = model({ hasSoftDelete: true });
    const { columns } = await list(undefined, TABLE, {
      ...adapter,
      ir: () => ({ models: [kept] }),
      meta: () => kept,
    });

    expect(finals(columns.actions)).toEqual(["ForceDeleteAction"]);
    expect(finals(columns.bulkActions)).toEqual([]);
  });
});
