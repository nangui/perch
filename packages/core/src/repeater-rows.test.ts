/**
 * A repeater's rows, from the record they are loaded with to the write.
 *
 * Two things a flat payload makes easy to get wrong. A row opened from the
 * record has to become keys and paths, never the loaded objects; and a row is
 * whatever the list names, however its fields are laid out inside it.
 */
import { describe, expect, it } from "vitest";
import { Hidden } from "./fields/hidden.js";
import { Repeater } from "./fields/repeater.js";
import { TextInput } from "./fields/text-input.js";
import { Grid, Schema, Section } from "./layout.js";
import type { ResolveOptions } from "./resolve.js";
import { dehydrate, resolveSchema } from "./resolve.js";
import { serialise } from "./serialise.js";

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
    opened: { rows: { posts: ["1", "2"] }, marks: {} },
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

describe("the rows a form was opened on", () => {
  const nested = Schema.make([
    Repeater.make("posts").schema([
      TextInput.make("title"),
      Repeater.make("notes").schema([TextInput.make("body")]),
    ]),
    Repeater.make("drafts")
      .schema([TextInput.make("title")])
      .hidden(),
  ]);
  const record = {
    id: 9,
    posts: [{ id: 1, title: "One", notes: [{ id: 5, body: "a" }] }],
    drafts: [{ id: 7, title: "secret" }],
  };
  const opening: ResolveOptions = { operation: "edit", record };

  it("are said once, for every repeater a reader can see", async () => {
    const { opened } = serialise(await resolveSchema(nested, record, opening));

    expect(opened?.rows).toEqual({ posts: ["1"], "posts.1.notes": ["5"] });
  });

  it("are not said on a round trip, whose list is the reader's", async () => {
    const sent: ResolveOptions = { ...opening, admitted: true };

    const again = serialise(await resolveSchema(nested, { posts: [] }, sent));

    expect(again).not.toHaveProperty("opened");
  });

  it("are not said where there is no repeater, or no record", async () => {
    const flat = Schema.make([TextInput.make("title")]);
    const { opened } = await resolveSchema(
      flat,
      { ...record, title: "a" },
      {
        ...opening,
        record: { ...record, title: "a" },
      },
    );

    expect(opened?.rows).toEqual({});
    expect(
      serialise(await resolveSchema(nested, {}, { operation: "create" })),
    ).not.toHaveProperty("opened");
  });
});

describe("a record that moved while the form was open", () => {
  const sent = (rows?: Record<string, string[]>): ResolveOptions => ({
    operation: "edit",
    admitted: true,
    record: RECORD,
    ...(rows === undefined ? {} : { opened: { rows, marks: {} } }),
  });

  it("keeps a row the reader was never shown", async () => {
    const options = sent({ posts: ["1"] });

    const saved = await resolveSchema(plain, { posts: [] }, options);

    expect(dehydrate(saved, options).relations?.["posts"]).toEqual({ delete: [1] });
  });

  it("deletes nothing for a request that does not say what it opened on", async () => {
    const saved = await resolveSchema(plain, { posts: ["1"] }, sent());

    expect(dehydrate(saved, sent()).relations?.["posts"]?.delete).toBeUndefined();
  });

  it("refuses to bring back a row somebody deleted", async () => {
    const { errors } = await resolveSchema(
      plain,
      { posts: ["1", "8", "2"], "posts.8.title": "Gone" },
      sent({ posts: ["1", "8", "2"] }),
    );

    expect(errors["posts"]).toBe(
      "Row 2 was deleted while this form was open. Remove it to save.",
    );
  });

  it("names every one of them", async () => {
    const { errors } = await resolveSchema(
      plain,
      { posts: ["8", "1", "9"] },
      sent({ posts: ["8", "1", "9"] }),
    );

    expect(errors["posts"]).toBe(
      "Rows 1, 3 were deleted while this form was open. Remove them to save.",
    );
  });

  it("says nothing once the reader removed it, and still creates new ones", async () => {
    const options = sent({ posts: ["1", "8"] });

    const saved = await resolveSchema(
      plain,
      { posts: ["1", "new"], "posts.new.title": "Three" },
      options,
    );

    expect(saved.errors).toEqual({});
    expect(dehydrate(saved, options).relations?.["posts"]?.create).toEqual([
      { set: { title: "Three" } },
    ]);
  });

  it("does not trip on a repeater named after something every object has", async () => {
    const odd = Schema.make([
      Repeater.make("constructor").schema([TextInput.make("title")]),
    ]);
    const options = { ...sent({}), record: { id: 9, constructor: ROWS } };

    const saved = await resolveSchema(odd, { constructor: ["1"] }, options);

    expect(dehydrate(saved, options).relations?.["constructor"]?.delete).toBe(
      undefined,
    );
  });
});

describe("a row's field called what one of the form's is", () => {
  const record = { id: 9, title: "Stored", posts: ROWS };
  const sent = { title: "Typed", posts: ["1"], "posts.1.title": "Row" };
  const options: ResolveOptions = { operation: "edit", record, admitted: true };
  const form = (posts: Repeater) => Schema.make([TextInput.make("title"), posts]);
  const rows = Repeater.make("posts");

  it.each([
    ["hidden", rows.schema([TextInput.make("title").visible(false)])],
    ["in a hidden repeater", rows.schema([TextInput.make("title")]).visible(false)],
  ])("leaves that one alone when it is %s", async (_, posts) => {
    const tree = await resolveSchema(form(posts), sent, options);

    expect(tree.state["title"]).toBe("Typed");
    expect(tree.state).not.toHaveProperty("posts.1.title");
    expect(dehydrate(tree, options).set).toEqual({ title: "Typed" });
  });

  it("is left alone when that one is hidden", async () => {
    const schema = Schema.make([
      TextInput.make("title").visible(false),
      rows.schema([TextInput.make("title")]),
    ]);

    const tree = await resolveSchema(schema, sent, options);

    expect(tree.state).not.toHaveProperty("title");
    expect(tree.state["posts.1.title"]).toBe("Row");
  });

  it("leaves that one on the page when it is the server's own", async () => {
    const schema = form(rows.schema([Hidden.make("title")]));

    const { state } = serialise(await resolveSchema(schema, sent, options));

    expect(state["title"]).toBe("Typed");
    expect(state).not.toHaveProperty("posts.1.title");
  });
});

describe("a row's field that was given no label", () => {
  const labels = async (field: TextInput): Promise<readonly (string | undefined)[]> => {
    const schema = Schema.make([Repeater.make("posts").schema([field])]);
    const resolved = await resolveSchema(schema, RECORD, {
      operation: "edit",
      record: RECORD,
    });
    const repeater = serialise(resolved).schema.children?.[0];
    return (repeater?.children ?? []).map((child) => child.label);
  };

  it("is named as it would be outside the row", async () => {
    // Read off its path, `posts.1.title`, it came out as "Posts 1 title": the
    // repeater's name and the row's key, in front of every field.
    expect(await labels(TextInput.make("title"))).toEqual(["Title", "Title"]);
    expect(await labels(TextInput.make("shortName"))).toEqual([
      "Short name",
      "Short name",
    ]);
  });

  it("keeps the one it was given, a deliberately empty one included", async () => {
    expect(await labels(TextInput.make("title").label("Heading"))).toEqual([
      "Heading",
      "Heading",
    ]);
    expect(await labels(TextInput.make("title").label(""))).toEqual(["", ""]);
  });
});
