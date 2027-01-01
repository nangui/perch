import { describe, expect, it, vi } from "vitest";
import type { DataAdapter, Ir, Query, Row } from "@perchjs/core";
import { Repeater, Schema, Select, resolveSchema, serialise } from "@perchjs/core";
import { optionLoader, withOptions } from "./relationship-options.js";

const IR: Ir = {
  models: [
    {
      name: "Post",
      fields: [
        { name: "id", kind: "scalar", type: "Int", isId: true, isRequired: true },
        { name: "authorId", kind: "scalar", type: "Int", isRequired: true },
      ],
      relations: [
        {
          name: "author",
          type: "many-to-one",
          targetModel: "Author",
          foreignKeyFields: ["authorId"],
          referencedFields: ["id"],
          isRequired: true,
          isList: false,
        },
      ],
      primaryKey: "id",
      hasSoftDelete: false,
    },
    {
      name: "Author",
      fields: [
        { name: "id", kind: "scalar", type: "Int", isId: true, isRequired: true },
        { name: "name", kind: "scalar", type: "String", isRequired: true },
        { name: "profile", kind: "scalar", type: "Json", isRequired: false },
      ],
      relations: [],
      primaryKey: "id",
      hasSoftDelete: false,
    },
  ],
} as unknown as Ir;

function adapterOf(rows: readonly Row[]): {
  data: DataAdapter;
  queries: Query[];
} {
  const queries: Query[] = [];
  const data = {
    ir: () => IR,
    findMany: (query: Query) => {
      queries.push(query);
      return Promise.resolve({ rows, total: rows.length });
    },
  } as unknown as DataAdapter;
  return { data, queries };
}

describe("loading the options a relationship declares", () => {
  it("lists the target rows, by key and label", async () => {
    const { data } = adapterOf([
      { id: 2, name: "Ada" },
      { id: 7, name: "Grace" },
    ]);

    const load = optionLoader(data, "Post");
    const options = await load?.({
      relationship: { name: "author", labelField: "name" },
      limit: 50,
    });

    expect(options).toEqual([
      { value: 2, label: "Ada" },
      { value: 7, label: "Grace" },
    ]);
  });

  it("asks for no more than the declared limit, in label order", async () => {
    const { data, queries } = adapterOf([]);

    await optionLoader(
      data,
      "Post",
    )?.({
      relationship: { name: "author", labelField: "name" },
      limit: 12,
    });

    expect(queries).toEqual([
      {
        model: "Author",
        take: 12,
        sort: [{ path: "name", direction: "asc" }],
        // Nobody reads how many there are, and counting a table is a read.
        count: false,
      },
    ]);
  });

  it("asks once however many times it is asked", async () => {
    const { data, queries } = adapterOf([{ id: 1, name: "Ada" }]);
    const load = optionLoader(data, "Post");
    const request = { relationship: { name: "author", labelField: "name" }, limit: 50 };

    await Promise.all([load?.(request), load?.(request), load?.(request)]);

    expect(queries).toHaveLength(1);
  });

  it("names a relation the model does not declare", async () => {
    const { data } = adapterOf([]);

    await expect(
      optionLoader(
        data,
        "Post",
      )?.({
        relationship: { name: "editor", labelField: "name" },
        limit: 50,
      }),
    ).rejects.toThrow("declares no relation `editor`");
  });

  it("names a label field the target does not have, before querying", async () => {
    const { data, queries } = adapterOf([]);

    await expect(
      optionLoader(
        data,
        "Post",
      )?.({
        relationship: { name: "author", labelField: "fullName" },
        limit: 50,
      }),
    ).rejects.toThrow("has no field `fullName`");
    expect(queries).toEqual([]);
  });

  it("refuses a label that is not text rather than printing an object", async () => {
    const { data } = adapterOf([{ id: 1, profile: { bio: "…" } }]);

    await expect(
      optionLoader(
        data,
        "Post",
      )?.({
        relationship: { name: "author", labelField: "profile" },
        limit: 50,
      }),
    ).rejects.toThrow("holds no text");
  });

  it("falls back to the key when a row has no label", async () => {
    const { data } = adapterOf([{ id: 4, name: null }]);

    const options = await optionLoader(
      data,
      "Post",
    )?.({
      relationship: { name: "author", labelField: "name" },
      limit: 50,
    });

    expect(options).toEqual([{ value: 4, label: "4" }]);
  });

  it("is nothing at all without an adapter", () => {
    expect(withOptions(null, "Post")).toEqual({});
  });
});

describe("a form declaring one", () => {
  it("reaches the renderer with its options filled", async () => {
    const { data } = adapterOf([{ id: 2, name: "Ada" }]);
    const schema = Schema.make([
      Select.make("authorId").relationship("author", "name"),
    ]);

    const resolved = await resolveSchema(
      schema,
      {},
      { operation: "create", ...withOptions(data, "Post") },
    );

    expect(serialise(resolved).schema.children?.[0]).toMatchObject({
      options: [{ value: 2, label: "Ada" }],
    });
  });

  it("prefers a declared list, and spends no query on the relation", async () => {
    const { data, queries } = adapterOf([{ id: 2, name: "Ada" }]);
    const schema = Schema.make([
      Select.make("authorId")
        .relationship("author", "name")
        .options({ "1": "Written by hand" }),
    ]);

    const resolved = await resolveSchema(
      schema,
      {},
      { operation: "create", ...withOptions(data, "Post") },
    );

    expect(serialise(resolved).schema.children?.[0]).toMatchObject({
      options: [{ value: "1", label: "Written by hand" }],
    });
    expect(queries).toEqual([]);
  });

  it("caps what it loads at the declared limit", async () => {
    const { data, queries } = adapterOf([]);
    const schema = Schema.make([
      Select.make("authorId").relationship("author", "name").optionsLimit(5),
    ]);

    await resolveSchema(
      schema,
      {},
      { operation: "create", ...withOptions(data, "Post") },
    );

    expect(queries[0]?.take).toBe(5);
  });

  it("issues one query per relationship field, not one per pass", async () => {
    const { data, queries } = adapterOf([{ id: 2, name: "Ada" }]);
    const schema = Schema.make([
      Select.make("authorId").relationship("author", "name"),
      Select.make("reviewerId").relationship("author", "name"),
    ]);

    await resolveSchema(
      schema,
      {},
      { operation: "create", ...withOptions(data, "Post") },
    );

    expect(queries).toHaveLength(1);
  });
});

describe("a select with no adapter behind it", () => {
  it("resolves without options rather than throwing", async () => {
    const schema = Schema.make([
      Select.make("authorId").relationship("author", "name"),
    ]);

    const resolved = await resolveSchema(schema, {}, { operation: "create" });

    expect(serialise(resolved).schema.children?.[0]).not.toHaveProperty("options");
  });
});

describe("the loader the controllers build", () => {
  it("is one memo per request, never shared between them", async () => {
    const { data, queries } = adapterOf([{ id: 1, name: "Ada" }]);
    const request = { relationship: { name: "author", labelField: "name" }, limit: 50 };

    await withOptions(data, "Post").loadOptions?.(request);
    await withOptions(data, "Post").loadOptions?.(request);

    expect(queries).toHaveLength(2);
  });
});

describe("a relation a select cannot carry", () => {
  it("names a composite key rather than picking one of its fields", async () => {
    const composite = {
      models: [
        {
          name: "Post",
          fields: [],
          relations: [
            {
              name: "author",
              type: "many-to-one",
              targetModel: "Author",
              foreignKeyFields: ["a", "b"],
              referencedFields: ["a", "b"],
              isRequired: true,
              isList: false,
            },
          ],
          primaryKey: "id",
          hasSoftDelete: false,
        },
      ],
    } as unknown as Ir;
    const data = {
      ir: () => composite,
      findMany: vi.fn(),
    } as unknown as DataAdapter;

    await expect(
      optionLoader(
        data,
        "Post",
      )?.({
        relationship: { name: "author", labelField: "name" },
        limit: 50,
      }),
    ).rejects.toThrow("a select carries one value");
  });
});

describe("a value the cap left outside the window", () => {
  // 60 rows, named so that the one being edited sorts last of all.
  const MANY: readonly Row[] = [
    ...Array.from({ length: 59 }, (_, i) => ({
      id: i + 1,
      name: `A${String(i).padStart(2, "0")}`,
    })),
    { id: 999, name: "Zoe" },
  ];

  function windowed(): { data: DataAdapter; queries: Query[] } {
    const queries: Query[] = [];
    const data = {
      ir: () => IR,
      findMany: (query: Query) => {
        queries.push(query);
        const clause = query.clauses?.[0];
        const rows =
          clause === undefined
            ? MANY.slice(0, query.take)
            : MANY.filter((row) => row["id"] === clause.value);
        return Promise.resolve({ rows, total: MANY.length });
      },
    } as unknown as DataAdapter;
    return { data, queries };
  }

  it("is fetched and kept, rather than silently dropped", async () => {
    const { data } = windowed();

    const options = await optionLoader(
      data,
      "Post",
    )?.({
      relationship: { name: "author", labelField: "name" },
      limit: 50,
      selected: 999,
    });

    expect(options?.[0]).toEqual({ value: 999, label: "Zoe" });
    expect(options).toHaveLength(51);
  });

  it("is matched as text, because that is how a form returns it", async () => {
    // The row sits inside the window; a strict comparison would fetch it again
    // and hand the reader the same author twice.
    const { data, queries } = windowed();

    const options = await optionLoader(
      data,
      "Post",
    )?.({
      relationship: { name: "author", labelField: "name" },
      limit: 50,
      selected: "3",
    });

    expect(options?.filter((option) => option.value === 3)).toHaveLength(1);
    expect(queries).toHaveLength(1);
  });

  it("is looked up as the type the column holds", async () => {
    // `"999"` from a form against an Int column matches nothing, which would
    // read as a deleted row and drop the value being edited.
    const { data, queries } = windowed();

    const options = await optionLoader(
      data,
      "Post",
    )?.({
      relationship: { name: "author", labelField: "name" },
      limit: 50,
      selected: "999",
    });

    expect(queries[1]?.clauses?.[0]?.value).toBe(999);
    expect(options?.[0]).toEqual({ value: 999, label: "Zoe" });
  });

  it("costs nothing when the value is already on the list", async () => {
    const { data, queries } = windowed();

    await optionLoader(
      data,
      "Post",
    )?.({
      relationship: { name: "author", labelField: "name" },
      limit: 50,
      selected: 1,
    });

    expect(queries).toHaveLength(1);
  });

  it.each(["abc", "1.5", "99999999999"])(
    "is not looked for where no row could have it: %s",
    async (selected) => {
      // The database would refuse the comparison, and the page with it.
      const { data, queries } = adapterOf([{ id: 2, name: "Ada" }]);
      const options = await optionLoader(
        data,
        "Post",
      )?.({
        relationship: { name: "author", labelField: "name" },
        limit: 50,
        selected,
      });

      expect(options).toEqual([{ value: 2, label: "Ada" }]);
      expect(queries).toHaveLength(1);
    },
  );

  it("leaves the list alone when the row is gone", async () => {
    const { data } = windowed();

    const options = await optionLoader(
      data,
      "Post",
    )?.({
      relationship: { name: "author", labelField: "name" },
      limit: 50,
      selected: 12345,
    });

    expect(options).toHaveLength(50);
  });

  it("asks for the missing row once across the passes of one request", async () => {
    const { data, queries } = windowed();
    const load = optionLoader(data, "Post");
    const request = {
      relationship: { name: "author", labelField: "name" },
      limit: 50,
      selected: 999,
    };

    await load?.(request);
    await load?.(request);

    expect(queries).toHaveLength(2);
  });

  it("reaches the renderer through a form being edited", async () => {
    const { data } = windowed();
    const schema = Schema.make([
      Select.make("authorId").relationship("author", "name"),
    ]);

    const resolved = await resolveSchema(
      schema,
      { authorId: 999 },
      {
        operation: "edit",
        record: { id: 1, authorId: 999 },
        ...withOptions(data, "Post"),
      },
    );

    const options = serialise(resolved).schema.children?.[0]?.options ?? [];
    expect(options.map((option) => option.value)).toContain(999);
  });
});

describe("a row that was deleted since the record chose it", () => {
  const AUTHORS: readonly Row[] = [{ id: 2, name: "Ada" }];

  /** Answers as a database leaving the deleted row out does. */
  function without(rows: readonly Row[]): { data: DataAdapter; queries: Query[] } {
    const queries: Query[] = [];
    const data = {
      ir: () => IR,
      findMany: (query: Query) => {
        queries.push(query);
        const clause = query.clauses?.[0];
        const found =
          clause === undefined
            ? rows
            : rows.filter((row) =>
                clause.operator === "in"
                  ? (clause.value as unknown[]).includes(row["id"])
                  : row["id"] === clause.value,
              );
        return Promise.resolve({ rows: found, total: found.length });
      },
    } as unknown as DataAdapter;
    return { data, queries };
  }

  const AUTHOR = Select.make("authorId").relationship("author", "name");
  const edited = async (
    data: DataAdapter,
    state: Record<string, unknown>,
    record: Row,
    schema = Schema.make([AUTHOR]),
    model = "Post",
  ) =>
    await resolveSchema(schema, state, {
      operation: "edit",
      record,
      ...withOptions(data, model),
    });
  const optionsAt = (
    resolved: Awaited<ReturnType<typeof edited>>,
    path: string,
  ): readonly unknown[] | undefined =>
    resolved.nodes.find((node) => node.path === path)?.options;

  it("is said to be deleted, where nothing was shown", async () => {
    const { data, queries } = without([]);
    const resolved = await edited(data, { authorId: 7 }, { id: 1, authorId: 7 });

    expect(optionsAt(resolved, "authorId")).toEqual([
      { value: 7, label: "Deleted record" },
    ]);
    expect(resolved.errors).toEqual({});
    // The window, and the row it left out. Saying so reads nothing more.
    expect(queries).toHaveLength(2);
  });

  it("stands before the rows that can still be chosen", async () => {
    const { data } = without(AUTHORS);
    const resolved = await edited(data, { authorId: "7" }, { id: 1, authorId: 7 });

    expect(optionsAt(resolved, "authorId")).toEqual([
      { value: 7, label: "Deleted record" },
      { value: 2, label: "Ada" },
    ]);
  });

  it("is not said of a key the record does not hold", async () => {
    // The form's value is the client's to set.
    const { data } = without(AUTHORS);
    const resolved = await edited(data, { authorId: 8 }, { id: 1, authorId: 7 });

    expect(optionsAt(resolved, "authorId")).toEqual([{ value: 2, label: "Ada" }]);
    expect(resolved.errors).toHaveProperty("authorId");
  });

  it("is not said of a row that is there", async () => {
    const { data } = without(AUTHORS);
    const resolved = await edited(data, { authorId: 2 }, { id: 1, authorId: 2 });

    expect(optionsAt(resolved, "authorId")).toEqual([{ value: 2, label: "Ada" }]);
  });

  it("is said in the row of a repeater that holds it, and in no other", async () => {
    const { data } = without(AUTHORS);
    const resolved = await edited(
      data,
      { posts: ["1", "new"], "posts.1.authorId": 7, "posts.new.authorId": 7 },
      { id: 1, authorId: 7, posts: [{ id: 1, authorId: 7 }] },
      Schema.make([Repeater.make("posts").relationship("posts").schema([AUTHOR])]),
    );

    expect(optionsAt(resolved, "posts.1.authorId")).toEqual([
      { value: 7, label: "Deleted record" },
      { value: 2, label: "Ada" },
    ]);
    expect(optionsAt(resolved, "posts.new.authorId")).toEqual([
      { value: 2, label: "Ada" },
    ]);
  });
});

describe("a select the reader cleared", () => {
  const WITH_ZERO: readonly Row[] = [
    { id: 0, name: "Row zero" },
    { id: 5, name: "Ada" },
  ];

  it("is no selection, and costs no lookup", async () => {
    const { data, queries } = adapterOf(WITH_ZERO);

    const options = await optionLoader(
      data,
      "Post",
    )?.({
      relationship: { name: "author", labelField: "name" },
      limit: 50,
      selected: "",
    });

    // `Number("")` is 0, and an id of 0 is a real row: without the guard the
    // empty value fetches it and the list carries it twice.
    expect(queries).toHaveLength(1);
    expect(options).toEqual([
      { value: 0, label: "Row zero" },
      { value: 5, label: "Ada" },
    ]);
  });

  it("counts whitespace as cleared", async () => {
    const { data, queries } = adapterOf(WITH_ZERO);

    await optionLoader(
      data,
      "Post",
    )?.({
      relationship: { name: "author", labelField: "name" },
      limit: 50,
      selected: "   ",
    });

    expect(queries).toHaveLength(1);
  });
});
