/**
 * What `.unique()` asks, and what it does with the answer.
 *
 * Core cannot query, so the double here stands for the table: it records every
 * question, because how many there are is half of what is being promised.
 */
import { describe, expect, it } from "vitest";
import type { UniqueRequest } from "./index.js";
import { Grid, Repeater, resolveSchema, Schema, TextInput } from "./index.js";

function table(...taken: readonly unknown[]) {
  const asked: UniqueRequest[] = [];
  return {
    asked,
    findTaken: (request: UniqueRequest) => {
      asked.push(request);
      return Promise.resolve(request.values.map((one) => taken.includes(one.value)));
    },
  };
}

const EMAIL = Schema.make([TextInput.make("email").email().unique()]);
const RECORD = { id: 7, email: "ada@example.com" };

describe("a field declared unique", () => {
  it("is refused where another row holds the value", async () => {
    const { findTaken } = table("ada@example.com");

    const { errors } = await resolveSchema(
      EMAIL,
      { email: "ada@example.com" },
      { operation: "create", user: null, findTaken },
    );

    expect(errors).toEqual({ email: "This value is already taken." });
  });

  it("passes where none does", async () => {
    const { findTaken } = table();

    const { errors } = await resolveSchema(
      EMAIL,
      { email: "ada@example.com" },
      { operation: "create", user: null, findTaken },
    );

    expect(errors).toEqual({});
  });

  it("names the record being edited, so it is not counted against itself", async () => {
    const { asked, findTaken } = table();
    const options = {
      operation: "edit" as const,
      user: null,
      record: RECORD,
      findTaken,
    };

    await resolveSchema(EMAIL, { email: "ada@example.com" }, options);

    expect(asked).toEqual([
      {
        relations: [],
        field: "email",
        values: [{ value: "ada@example.com", record: RECORD }],
      },
    ]);
  });

  it("does not name it where the declaration counts it", async () => {
    const { asked, findTaken } = table();
    const strict = Schema.make([
      TextInput.make("email").unique({ ignoreRecord: false }),
    ]);
    const options = {
      operation: "edit" as const,
      user: null,
      record: RECORD,
      findTaken,
    };

    await resolveSchema(strict, { email: "ada@example.com" }, options);

    expect(asked[0]?.values).toEqual([{ value: "ada@example.com" }]);
  });

  it("asks about what the column will hold, not what was typed", async () => {
    const { findTaken } = table("ada@example.com");
    const lowered = Schema.make([
      TextInput.make("email")
        .unique()
        .dehydrateStateUsing((value) => String(value).toLowerCase()),
    ]);

    const { errors } = await resolveSchema(
      lowered,
      { email: "Ada@Example.com" },
      { operation: "create", user: null, findTaken },
    );

    expect(Object.keys(errors)).toEqual(["email"]);
  });

  it("asks nothing about a value that is refused already, or not written", async () => {
    const { asked, findTaken } = table();
    const schema = Schema.make([
      TextInput.make("email").email().unique(),
      TextInput.make("hidden")
        .unique()
        .visible(() => false),
      TextInput.make("note").unique().dehydrated(false),
      TextInput.make("code").unique(),
    ]);

    await resolveSchema(
      schema,
      { email: "nobody", hidden: "a", note: "b", code: null },
      { operation: "create", user: null, findTaken },
    );

    expect(asked).toEqual([]);
  });

  it("says what the field said to say", async () => {
    const { findTaken } = table("ada@example.com");
    const worded = Schema.make([
      TextInput.make("email")
        .unique()
        .validationMessages({ unique: "Already invited." }),
    ]);

    const { errors } = await resolveSchema(
      worded,
      { email: "ada@example.com" },
      { operation: "create", user: null, findTaken },
    );

    expect(errors).toEqual({ email: "Already invited." });
  });
});

describe("a unique field in a repeater", () => {
  const LINES = Schema.make([
    Repeater.make("lines")
      .relationship("items")
      .schema([Grid.make(2).schema([TextInput.make("sku").unique()])]),
  ]);

  it("asks once for every row, and names the row each value is on", async () => {
    const { asked, findTaken } = table("b");
    const stored = { id: 1, sku: "a" };

    const { errors } = await resolveSchema(
      LINES,
      { lines: ["1", "new"], "lines.1.sku": "a", "lines.new.sku": "b" },
      {
        operation: "edit",
        user: null,
        admitted: true,
        record: { id: 9, items: [stored] },
        findTaken,
      },
    );

    expect(asked).toEqual([
      {
        relations: ["items"],
        field: "sku",
        values: [{ value: "a", record: stored }, { value: "b" }],
      },
    ]);
    expect(errors).toEqual({ "lines.new.sku": "This value is already taken." });
  });

  it("refuses the second of two rows holding one value", async () => {
    const { findTaken } = table();

    const { errors } = await resolveSchema(
      LINES,
      { lines: ["x", "y"], "lines.x.sku": "same", "lines.y.sku": "same" },
      { operation: "create", user: null, findTaken },
    );

    expect(errors).toEqual({ "lines.y.sku": "This value is already taken." });
  });
});
