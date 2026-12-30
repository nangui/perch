/**
 * What a form shows of its record where no client answered.
 */
import type { FormState, Row } from "@perchjs/core";
import { dehydrate, Hidden, Repeater, Schema, TextInput, Toggle } from "@perchjs/core";
import { describe, expect, it } from "vitest";
import { admit } from "./admission.js";

const settle = (schema: Schema, record: Row, state: FormState, user?: unknown) =>
  admit({
    schema,
    state,
    operation: "edit",
    user,
    record,
    shown: () => Promise.resolve(record),
  });

const options = (record: Row) => ({ operation: "edit" as const, record });

describe("what the reader's own answers hid", () => {
  it("is not read back, so what replaced it is kept", async () => {
    // One or the other. The record has the first, the reader chose the second.
    const schema = Schema.make([
      TextInput.make("phone").visible(({ get }) => !get("email")),
      TextInput.make("email").visible(({ get }) => !get("phone")),
    ]);

    const { accepted, tree } = await settle(
      schema,
      { phone: "555", email: null },
      { email: "ada@example.com" },
    );

    expect(accepted).toEqual({ email: "ada@example.com" });
    expect(tree.state).toEqual({ email: "ada@example.com" });
  });

  it("stops deciding what else is shown", async () => {
    const schema = Schema.make([
      Toggle.make("ships"),
      TextInput.make("country").visible(({ get }) => get("ships") === true),
      TextInput.make("region").visible(({ get }) => get("country") === "fr"),
    ]);

    const { tree } = await settle(
      schema,
      { ships: true, country: "fr", region: "Bretagne" },
      { ships: false },
    );

    expect(tree.state).toEqual({ ships: false });
  });
});

describe("what a filled gap unlocks", () => {
  it("is judged against the form as it then stands", async () => {
    const schema = Schema.make([
      TextInput.make("kind").disabled(),
      TextInput.make("vat").visible(({ get }) => get("kind") === "company"),
      TextInput.make("nickname").visible(({ get }) => get("kind") !== "company"),
    ]);

    const { accepted, tree } = await settle(
      schema,
      { kind: "company", vat: "FR1", nickname: "secret" },
      { vat: "FR2", nickname: "forged" },
    );

    expect(accepted).toEqual({ vat: "FR2" });
    expect(tree.state).toEqual({ kind: "company", vat: "FR2" });
  });

  it("says nothing of a field this reader may not see", async () => {
    const schema = Schema.make([
      TextInput.make("title").disabled(),
      TextInput.make("salary").visible(({ user }) => user === "admin"),
      TextInput.make("password").password(),
    ]);
    const record = { title: "Ada", salary: "90000", password: "$2b$hash" };

    expect((await settle(schema, record, {}, "clerk")).tree.state).toEqual({
      title: "Ada",
    });
  });
});

describe("a value the reader sent and the field refused", () => {
  it("is not replaced by the one in the record", async () => {
    const { tree } = await settle(
      Schema.make([TextInput.make("age")]),
      { age: 36 },
      { age: { forged: true } },
    );

    expect(tree.state).not.toHaveProperty("age");
  });
});

describe("the write", () => {
  it("leaves out what nobody sent, and gives no transform the stored value", async () => {
    const seen: unknown[] = [];
    const schema = Schema.make([
      TextInput.make("title"),
      TextInput.make("token")
        .disabled()
        .dehydrateStateUsing((value) => {
          seen.push(value);
          return value;
        }),
    ]);
    const record = { title: "Old", token: "hashed" };

    const { tree } = await settle(schema, record, { title: "New" });

    expect(tree.state["token"]).toBe("hashed");
    expect(dehydrate(tree, options(record)).set).toEqual({ title: "New" });
    expect(seen).toEqual([undefined]);
  });

  it("still lets a transform read a locked field beside its own", async () => {
    const schema = Schema.make([
      TextInput.make("prefix").disabled(),
      TextInput.make("code").dehydrateStateUsing(
        (value, { get }) => `${String(get("prefix"))}-${String(value)}`,
      ),
    ]);
    const record = { prefix: "FR", code: "FR-1" };

    const { tree } = await settle(schema, record, { code: "2" });

    expect(dehydrate(tree, options(record)).set).toEqual({ code: "FR-2" });
  });

  it("does not refuse a stored value the reader has no way to correct", async () => {
    const schema = Schema.make([TextInput.make("code").maxLength(3).disabled()]);

    const { tree } = await settle(schema, { code: "too long" }, {});

    expect(tree.errors).toEqual({});
  });
});

describe("what fills its own gap already", () => {
  it("is left to do so", async () => {
    const schema = Schema.make([
      Hidden.make("author"),
      TextInput.make("status").default("draft").disabled(),
      Repeater.make("notes")
        .relationship("notes")
        .schema([TextInput.make("body")]),
    ]);
    const record = { author: "ada", status: "live", notes: [{ id: 7, body: "one" }] };

    const { tree } = await settle(schema, record, {});

    expect(tree.state).toEqual({
      author: "ada",
      status: "live",
      notes: ["7"],
      "notes.7.body": "one",
      "notes.7.id": 7,
    });
    expect(dehydrate(tree, options(record)).set).toMatchObject({ status: "live" });
  });
});
