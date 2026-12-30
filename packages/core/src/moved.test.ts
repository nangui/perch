/**
 * What a form was given, against what the record holds by the time it is saved.
 */
import { describe, expect, it } from "vitest";
import { DateTimePicker } from "./fields/date-time-picker.js";
import { Hidden } from "./fields/hidden.js";
import { KeyValue } from "./fields/key-value.js";
import { Repeater } from "./fields/repeater.js";
import { TagsInput } from "./fields/tags-input.js";
import { TextInput } from "./fields/text-input.js";
import type { Component } from "./component.js";
import { Schema } from "./layout.js";
import { movedSince, openedAgain } from "./moved.js";
import type { FormState, OpenedOn, ResolveOptions } from "./resolve.js";
import { resolveSchema } from "./resolve.js";
import { serialise } from "./serialise.js";

type Held = Record<string, unknown>;

/** What a browser holds: the payload, after it has been through JSON. */
async function opening(form: Component, record: Held, shown: Held = record) {
  const tree = await resolveSchema(form, shown, { operation: "edit", record });
  return JSON.parse(JSON.stringify(serialise(tree))) as {
    state: FormState;
    opened?: OpenedOn;
  };
}

async function saving(
  form: Component,
  record: Held,
  state: FormState,
  opened: OpenedOn | undefined,
  shown: Held = record,
) {
  const options: ResolveOptions = {
    operation: "edit",
    admitted: true,
    record,
    ...(opened === undefined ? {} : { opened }),
  };
  const tree = await resolveSchema(form, state, options);
  return {
    moved: movedSince(form, tree, state, options, shown),
    opened: openedAgain(form, tree, options, shown),
  };
}

const post = Schema.make([TextInput.make("title"), TextInput.make("body")]);
const ROW = { id: 1, title: "Title", body: "Body" };

describe("the marks a form opens with", () => {
  it("are one per field, and say nothing that can be read", async () => {
    const { opened } = await opening(post, ROW);

    expect(Object.keys(opened?.marks ?? {})).toEqual(["title", "body"]);
    expect(JSON.stringify(opened)).not.toContain("Title");
  });

  it("cover the rows of a repeater", async () => {
    const form = Schema.make([
      Repeater.make("posts").schema([TextInput.make("title")]),
    ]);

    const { opened } = await opening(form, { id: 9, posts: [ROW] });

    expect(opened?.rows).toEqual({ posts: ["1"] });
    expect(Object.keys(opened?.marks ?? {})).toEqual(["posts.1.title"]);
  });

  it("leave out what the reader is not given, or a save does not write", async () => {
    const form = Schema.make([
      TextInput.make("secret").password(),
      Hidden.make("owner"),
      TextInput.make("unseen").hidden(),
      TextInput.make("shown").dehydrated(false),
      TextInput.make("nowhere"),
    ]);
    const row = { id: 1, secret: "HASH", owner: 3, unseen: "x", shown: "y" };

    expect(await opening(form, row)).not.toHaveProperty("opened");
  });

  it("leave out a value a hook put something else in place of", async () => {
    // A digest of a number somebody masked is a way to find the number.
    const { opened } = await opening(post, ROW, { ...ROW, title: "***" });

    expect(Object.keys(opened?.marks ?? {})).toEqual(["body"]);
  });

  it("are given where the record is edited, and nowhere else", async () => {
    const record = ROW;
    for (const options of [
      { operation: "view", record },
      { operation: "edit", record, standalone: true },
      { operation: "create" },
    ] as const) {
      const tree = await resolveSchema(post, ROW, options);
      expect(serialise(tree)).not.toHaveProperty("opened");
    }
  });
});

describe("a value that moved", () => {
  const NOW = { ...ROW, title: "Theirs" };

  it("is taken where the reader left it alone", async () => {
    const { state, opened } = await opening(post, ROW);

    const { moved } = await saving(post, NOW, { ...state, body: "Mine" }, opened);

    expect(moved).toEqual({ taken: { title: "Theirs" }, kept: [] });
  });

  it("is kept where the reader typed over it", async () => {
    const { state, opened } = await opening(post, ROW);

    const { moved } = await saving(post, NOW, { ...state, title: "Mine" }, opened);

    expect(moved).toEqual({ taken: {}, kept: ["title"] });
  });

  it("is nothing to say where both arrived at the same one", async () => {
    const { state, opened } = await opening(post, ROW);

    const { moved } = await saving(post, NOW, { ...state, title: "Theirs" }, opened);

    expect(moved).toEqual({ taken: {}, kept: [] });
  });

  it("is said once: the marks that come back are of what is there now", async () => {
    const { state, opened } = await opening(post, ROW);
    const typed = { ...state, title: "Mine" };
    const first = await saving(post, NOW, typed, opened);

    const { moved } = await saving(post, NOW, typed, first.opened);

    expect(moved.kept).toEqual([]);
  });

  it("goes unsaid without a mark, as for a script", async () => {
    const sent = { title: "Mine", body: "Body" };

    for (const opened of [undefined, { rows: {}, marks: {} }]) {
      const { moved } = await saving(post, NOW, sent, opened);
      expect(moved).toEqual({ taken: {}, kept: [] });
    }
  });

  it("goes unsaid for a field that was not sent, which nothing writes", async () => {
    const { opened } = await opening(post, ROW);

    const { moved } = await saving(post, NOW, { body: "Mine" }, opened);

    expect(moved).toEqual({ taken: {}, kept: [] });
  });

  it("is found in the row it is in", async () => {
    const form = Schema.make([
      Repeater.make("posts").schema([TextInput.make("title")]),
    ]);
    const two = (second: string) => ({
      id: 9,
      posts: [
        { id: 1, title: "Same" },
        { id: 2, title: second },
      ],
    });
    const { state, opened } = await opening(form, two("Two"));

    const { moved } = await saving(form, two("Theirs"), state, opened);

    expect(moved).toEqual({ taken: { "posts.2.title": "Theirs" }, kept: [] });
  });

  it("is not answered about where a hook now masks it", async () => {
    // Whoever sends a mark chooses it, so an answer here would test a guess.
    const { state, opened } = await opening(post, ROW);

    const { moved } = await saving(post, NOW, { ...state, title: "guess" }, opened, {
      ...NOW,
      title: "***",
    });

    expect(moved).toEqual({ taken: {}, kept: [] });
  });
});

describe("a value that did not move", () => {
  it("is not said to have, whatever the column gives back", async () => {
    const form = Schema.make([
      TextInput.make("count").numeric(),
      TextInput.make("nothing"),
      TextInput.make("raw"),
      DateTimePicker.make("at"),
      TagsInput.make("tags").separator(","),
      KeyValue.make("settings"),
    ]);
    const record = (): Held => ({
      id: 1,
      count: 3,
      nothing: null,
      raw: new Date("2026-01-02T03:04:05.678Z"),
      at: new Date("2026-01-02T03:04:05.678Z"),
      tags: "a, b,,",
      settings: { b: "2", a: "1" },
    });
    const { state, opened } = await opening(form, record());
    expect(Object.keys(opened?.marks ?? {})).toHaveLength(6);

    const { moved } = await saving(form, record(), state, opened);
    expect(moved).toEqual({ taken: {}, kept: [] });

    // And left alone, each of them is seen to be left alone.
    const other = {
      id: 1,
      count: 4,
      nothing: "x",
      raw: "y",
      at: new Date("2027-01-02T03:04:05.678Z"),
      tags: "c",
      settings: { a: "9" },
    };
    const later = await saving(form, other, state, opened);
    expect(later.moved.kept).toEqual([]);
    expect(Object.keys(later.moved.taken)).toHaveLength(6);
  });

  it("is the same whether a blank is null or empty", async () => {
    const { state, opened } = await opening(post, { ...ROW, body: null });

    const { moved } = await saving(post, { ...ROW, body: "" }, state, opened);

    expect(moved).toEqual({ taken: {}, kept: [] });
  });
});

describe("the marks a save answers with", () => {
  it("keep those of a field that is hidden for now", async () => {
    const form = Schema.make([
      TextInput.make("title"),
      TextInput.make("body").visible(({ get }) => get("title") !== "hide"),
    ]);
    const { state, opened } = await opening(form, ROW);

    const hidden = await saving(form, ROW, { ...state, title: "hide" }, opened);

    expect(hidden.opened?.marks["body"]).toBe(opened?.marks["body"]);
  });

  it("are none for a caller that sent none", async () => {
    expect((await saving(post, ROW, ROW, undefined)).opened).toBeUndefined();
  });
});
