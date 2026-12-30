/**
 * A repeater's rows, from the record they are loaded with to the write.
 *
 * Two things a flat payload makes easy to get wrong. A row opened from the
 * record has to become keys and paths, never the loaded objects; and a row is
 * whatever the list names, however its fields are laid out inside it.
 */
import { describe, expect, it } from "vitest";
import { Repeater } from "./fields/repeater.js";
import { TextInput } from "./fields/text-input.js";
import { Grid, Schema, Section } from "./layout.js";
import type { ResolveOptions } from "./resolve.js";
import { dehydrate, resolveSchema } from "./resolve.js";

const ROWS = [
  { id: 1, title: "One" },
  { id: 2, title: "Two" },
];
const RECORD = { id: 9, posts: ROWS };

const plain = Schema.make([Repeater.make("posts").schema([TextInput.make("title")])]);

describe("opening", () => {
  it("reads the rows of a record handed over whole", async () => {
    // What the Edit page does: the row is the state it opens on.
    const { state } = await resolveSchema(plain, RECORD, {
      operation: "edit",
      record: RECORD,
    });

    expect(state["posts"]).toEqual(["1", "2"]);
    expect(state["posts.1.title"]).toBe("One");
    expect(state["posts.2.title"]).toBe("Two");
  });

  it("shows the rows a hook rewrote rather than the ones it was given", async () => {
    const filled = { ...RECORD, posts: [{ id: 1, title: "ONE" }] };

    const { state } = await resolveSchema(plain, filled, {
      operation: "edit",
      record: RECORD,
    });

    expect(state["posts"]).toEqual(["1"]);
    expect(state["posts.1.title"]).toBe("ONE");
  });

  it("reads them at any depth, and without a record behind the page", async () => {
    const nested = Schema.make([
      Repeater.make("groups")
        .relationship("sections")
        .schema([Repeater.make("posts").schema([TextInput.make("title")])]),
    ]);

    const { state } = await resolveSchema(
      nested,
      { sections: [{ id: 5, posts: ROWS }] },
      { operation: "edit" },
    );

    expect(state["groups"]).toEqual(["5"]);
    expect(state["groups.5.posts"]).toEqual(["1", "2"]);
    expect(state["groups.5.posts.2.title"]).toBe("Two");
  });
});

describe("a row whose fields sit in a layout", () => {
  const laidOut = Schema.make([
    Repeater.make("posts").schema([
      Grid.make(2).schema([
        Section.make("Words").schema([TextInput.make("title")]),
        TextInput.make("slug"),
      ]),
    ]),
  ]);
  const options: ResolveOptions = {
    operation: "edit",
    admitted: true,
    record: RECORD,
  };

  it("is written, and not deleted", async () => {
    const saved = await resolveSchema(
      laidOut,
      {
        posts: ["1", "2", "new"],
        "posts.1.title": "Changed",
        "posts.1.slug": "changed",
        "posts.2.title": "Two",
        "posts.new.title": "Three",
      },
      options,
    );

    expect(dehydrate(saved, options).relations?.["posts"]).toEqual({
      create: [{ set: { title: "Three" } }],
      update: [
        { id: 1, data: { set: { title: "Changed", slug: "changed" } } },
        { id: 2, data: { set: { title: "Two" } } },
      ],
    });
  });
});

describe("which rows go", () => {
  const options: ResolveOptions = {
    operation: "edit",
    admitted: true,
    record: RECORD,
  };

  it("deletes the one the list stopped naming, and no other", async () => {
    const saved = await resolveSchema(plain, { posts: ["2"] }, options);

    expect(dehydrate(saved, options).relations?.["posts"]?.delete).toEqual([1]);
  });

  it("keeps a row the list names and nothing is written to", async () => {
    const shown = Schema.make([
      Repeater.make("posts").schema([TextInput.make("title").disabled()]),
    ]);

    const saved = await resolveSchema(shown, { posts: ["1", "2"] }, options);

    expect(dehydrate(saved, options).relations?.["posts"]?.delete).toBeUndefined();
  });

  it("keeps the rows past a limit nobody could see them over", async () => {
    // The tree stops building rows at the limit. What it did not build, the
    // reader did not remove.
    const capped = Schema.make([
      Repeater.make("posts")
        .maxItems(1)
        .schema([TextInput.make("title")]),
    ]);

    const saved = await resolveSchema(capped, {}, options);

    expect(dehydrate(saved, options).relations?.["posts"]?.delete).toBeUndefined();
  });
});
