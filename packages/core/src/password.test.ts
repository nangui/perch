/**
 * What a password field holds: what was typed, and never what is stored.
 *
 * The two arrive through the same function, so the difference has to be said by
 * whoever calls it. State that crossed the boundary is what a reader sent, and
 * anything else came from a row.
 */
import { describe, expect, it } from "vitest";
import { Repeater } from "./fields/repeater.js";
import { TextInput } from "./fields/text-input.js";
import { Schema, Section } from "./layout.js";
import type { ResolveOptions } from "./resolve.js";
import { dehydrate, resolveSchema } from "./resolve.js";
import { serialise } from "./serialise.js";

const ROW = { id: 1, name: "Ada", password: "STORED" };
const OPENING: ResolveOptions = { operation: "edit", record: ROW };
const SENT: ResolveOptions = { ...OPENING, admitted: true };

const form = (password = TextInput.make("password").password()) =>
  Schema.make([TextInput.make("name"), password]);

describe("opening a form on a row", () => {
  it("leaves the stored password out, and nothing else", async () => {
    const opened = await resolveSchema(form(), ROW, OPENING);

    expect(opened.state).toEqual({ id: 1, name: "Ada" });
    expect(JSON.stringify(serialise(opened))).not.toContain("STORED");
  });

  it("leaves it out of a repeater's rows", async () => {
    const team = Schema.make([
      Repeater.make("users").schema([
        TextInput.make("name"),
        TextInput.make("password").password(),
      ]),
    ]);
    const record = { id: 9, users: [ROW] };

    const opened = await resolveSchema(team, {}, { operation: "edit", record });

    expect(opened.state["users.1.name"]).toBe("Ada");
    expect(opened.state).not.toHaveProperty(["users.1.password"]);
  });

  it("leaves it out of rows handed over as they were loaded", async () => {
    // What a hook spreading the row gives back: the relation's own objects,
    // under the path of the list, where no field's path reaches inside them.
    const team = Schema.make([
      Repeater.make("teams").schema([
        Repeater.make("users").schema([
          Section.make("Access").schema([TextInput.make("password").password()]),
        ]),
      ]),
    ]);
    const state = { teams: [{ id: 3, users: [ROW] }] };

    const opened = await resolveSchema(team, state, { operation: "edit" });

    expect(opened.state["teams"]).toEqual([{ id: 3, users: [{ id: 1, name: "Ada" }] }]);
  });

  it("does not fill the blank from a default", async () => {
    // It would be written on the next save, over somebody's password.
    const declared = form(TextInput.make("password").password().default("changeme"));

    const opened = await resolveSchema(declared, ROW, OPENING);

    expect(opened.state).not.toHaveProperty("password");
  });

  it("does not mark it required, the row having one already", async () => {
    const declared = form(TextInput.make("password").password().required());

    const opened = await resolveSchema(declared, ROW, OPENING);

    expect(
      opened.nodes.find((one) => one.path === "password")?.required,
    ).toBeUndefined();
    expect(opened.errors).toEqual({});
  });
});

describe("what a reader sent", () => {
  it("keeps what they typed, and sends it back to them", async () => {
    const typed = await resolveSchema(form(), { password: "hunter22" }, SENT);

    expect(serialise(typed).state["password"]).toBe("hunter22");
    expect(dehydrate(typed, SENT).set).toEqual({ password: "hunter22" });
  });

  it.each([undefined, null, ""])("reads %j as unchanged", async (blank) => {
    const declared = form(
      TextInput.make("password")
        .password()
        .required()
        .minLength(8)
        .dehydrateStateUsing((value) => `hashed:${String(value)}`),
    );
    const state = blank === undefined ? { name: "B" } : { name: "B", password: blank };

    const saved = await resolveSchema(declared, state, SENT);

    expect(saved.errors).toEqual({});
    expect(dehydrate(saved, SENT).set).toEqual({ name: "B" });
  });

  it("still judges a password that was typed", async () => {
    const declared = form(TextInput.make("password").password().minLength(8));

    const saved = await resolveSchema(declared, { password: "short" }, SENT);

    expect(saved.errors["password"]).toBe("Must be at least 8 characters.");
  });

  it("requires one where the row holds none", async () => {
    const declared = form(TextInput.make("password").password().required());
    const options = { ...SENT, record: { ...ROW, password: null } };

    const saved = await resolveSchema(declared, { name: "B" }, options);

    expect(saved.errors["password"]).toBe("This field is required.");
  });

  it("tells a new row of a repeater from one that has a password", async () => {
    const team = Schema.make([
      Repeater.make("users").schema([
        TextInput.make("name"),
        TextInput.make("password").password().required(),
      ]),
    ]);
    const options: ResolveOptions = {
      operation: "edit",
      admitted: true,
      record: { id: 9, users: [ROW] },
    };
    const sent = {
      users: ["1", "new"],
      "users.1.name": "A",
      "users.new.name": "B",
    };

    const saved = await resolveSchema(team, sent, options);

    expect(saved.errors).toEqual({ "users.new.password": "This field is required." });
    expect(dehydrate(saved, options).relations?.["users"]?.update).toEqual([
      { id: 1, data: { set: { name: "A" } } },
    ]);
  });

  it("requires one on a create, whatever else is true", async () => {
    const declared = form(TextInput.make("password").password().required());

    const saved = await resolveSchema(
      declared,
      { name: "B" },
      { operation: "create", admitted: true },
    );

    expect(saved.errors["password"]).toBe("This field is required.");
  });

  it("requires one on a page of its own, which has asked for a new one", async () => {
    // A page called "Change password" is about a row that has one, and a blank
    // there is a reader who has not answered.
    const declared = form(TextInput.make("password").password().required());

    const saved = await resolveSchema(
      declared,
      { name: "B" },
      { ...SENT, standalone: true },
    );

    expect(saved.errors["password"]).toBe("This field is required.");
  });
});
