/**
 * A value its column could not hold, said on the field it was typed in.
 *
 * Core has no table to read a type from, so it asks about each value a write
 * would carry, once the form's own rules have passed, and puts the answer
 * where the reader is looking.
 */
import { describe, expect, it } from "vitest";
import { Repeater, resolveSchema, Schema, TextInput } from "./index.js";
import type { ColumnValue } from "./index.js";

/** A table whose every column holds up to 100. */
function table() {
  const asked: ColumnValue[] = [];
  return {
    asked,
    misfit: (one: ColumnValue): string | undefined => {
      asked.push(one);
      return Number(one.value) > 100 ? "This number is too large." : undefined;
    },
  };
}
const CREATE = { operation: "create", user: null } as const;

describe("a value the column could not hold", () => {
  it("is an error on its own field", async () => {
    const { misfit } = table();
    const { errors } = await resolveSchema(
      Schema.make([
        TextInput.make("count").numeric(),
        TextInput.make("size").numeric(),
      ]),
      { count: "500", size: "5" },
      { ...CREATE, misfit },
    );

    expect(errors).toEqual({ count: "This number is too large." });
  });

  it("is said in the application's words where it has some", async () => {
    const { misfit } = table();
    const { errors } = await resolveSchema(
      Schema.make([
        TextInput.make("count")
          .numeric()
          .validationMessages({ numeric: "Not that one." }),
      ]),
      { count: "500" },
      { ...CREATE, misfit },
    );

    expect(errors).toEqual({ count: "Not that one." });
  });

  it("is looked for among the columns of the rows it is in", async () => {
    const { asked, misfit } = table();
    const { errors } = await resolveSchema(
      Schema.make([
        Repeater.make("items")
          .relationship("lines")
          .schema([TextInput.make("count").numeric()]),
      ]),
      { items: ["a", "b"], "items.a.count": "5", "items.b.count": "500" },
      { ...CREATE, misfit },
    );

    expect(errors).toEqual({ "items.b.count": "This number is too large." });
    expect(asked).toEqual([
      { relations: ["lines"], field: "count", value: "5" },
      { relations: ["lines"], field: "count", value: "500" },
    ]);
  });

  it("is asked about as it would be written", async () => {
    const { asked, misfit } = table();
    await resolveSchema(
      Schema.make([
        TextInput.make("price")
          .numeric()
          .dehydrateStateUsing((value) => Number(value) * 100),
      ]),
      { price: "2" },
      { ...CREATE, misfit },
    );

    expect(asked).toEqual([{ relations: [], field: "price", value: 200 }]);
  });

  it("is not asked about one nobody writes, nor one already refused", async () => {
    const { asked, misfit } = table();
    await resolveSchema(
      Schema.make([
        TextInput.make("empty").numeric(),
        TextInput.make("hidden").numeric().hidden(),
        TextInput.make("kept").numeric().dehydrated(false),
        TextInput.make("wrong").numeric(),
      ]),
      { empty: "", hidden: "500", kept: "500", wrong: "many" },
      { ...CREATE, misfit },
    );

    expect(asked).toEqual([]);
  });
});
