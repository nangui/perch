/**
 * What the panel asks when the action did not say.
 *
 * It asked "Are you sure?" over two buttons, and a reader who had opened the
 * menu one row too low learned nothing from it. The question is the last thing
 * between a misclick and a lost record, so it names what would go.
 */
import type { ActionNode, ColumnNode, Row } from "@perchjs/core";
import { describe, expect, it } from "vitest";
import { asking } from "./asking.js";

const DELETE: ActionNode = {
  type: "DeleteAction",
  name: "DeleteAction",
  trigger: "run",
  confirmation: {},
};
const COLUMNS: readonly ColumnNode[] = [
  { type: "ImageColumn", path: "photo" },
  { type: "TextColumn", path: "species.name" },
  { type: "TextColumn", path: "seenAt", format: "dateTime" },
  { type: "TextColumn", path: "site.name" },
  { type: "TextColumn", path: "notes" },
];
const OWL: Row = {
  id: 1,
  photo: "/files/owl.jpg",
  species: { name: "Barn Owl" },
  seenAt: "2026-07-08T19:03:00.000Z",
  site: { name: "Ashdown Ridge" },
  notes: "Over the barn",
};

describe("one record", () => {
  it("is named by what the table shows of it", () => {
    expect(asking(DELETE, [OWL], COLUMNS)).toEqual({
      heading: "Delete this record?",
      description: "Barn Owl, Ashdown Ridge",
      confirmLabel: "Delete",
    });
  });

  it("says nothing of it where no column holds words", () => {
    expect(asking(DELETE, [{ id: 1, notes: " " }], COLUMNS)).toEqual({
      heading: "Delete this record?",
      confirmLabel: "Delete",
    });
  });

  it("does not repeat a word two columns share", () => {
    const row = { ...OWL, site: { name: "Barn Owl" }, notes: null };
    expect(asking(DELETE, [row], COLUMNS).description).toBe("Barn Owl");
  });

  it("cuts a paragraph short", () => {
    const row = { id: 1, notes: "a".repeat(400) };
    expect(asking(DELETE, [row], COLUMNS).description).toBe(`${"a".repeat(60)}…`);
  });
});

describe("several records", () => {
  it("are counted", () => {
    expect(asking(DELETE, [OWL, { ...OWL, id: 2 }], COLUMNS)).toEqual({
      heading: "Delete 2 records?",
      confirmLabel: "Delete",
    });
  });
});

describe("an action with a name of its own", () => {
  // No English sentence is built around a label: it may be in any language.
  const labelled: ActionNode = { ...DELETE, label: "Supprimer" };

  it("asks with it", () => {
    expect(asking(labelled, [OWL], COLUMNS)).toEqual({
      heading: "Supprimer?",
      description: "Barn Owl, Ashdown Ridge",
      confirmLabel: "Supprimer",
    });
  });

  it("counts several under it", () => {
    expect(asking(labelled, [OWL, { ...OWL, id: 2 }], COLUMNS).description).toBe(
      "2 records",
    );
  });

  it("does not add a second question mark", () => {
    expect(asking({ ...DELETE, label: "Sure?" }, [OWL], COLUMNS).heading).toBe("Sure?");
  });
});

describe("words the action declared", () => {
  it("are left alone, with nothing put under a heading that stands by itself", () => {
    const confirmation = { heading: "Delete this person?", confirmLabel: "Yes" };
    expect(asking({ ...DELETE, confirmation }, [OWL], COLUMNS)).toEqual(confirmation);
  });

  it("keep their description under the heading nobody wrote", () => {
    const confirmation = { description: "This cannot be undone." };
    expect(asking({ ...DELETE, confirmation }, [OWL], COLUMNS)).toEqual({
      heading: "Delete this record?",
      description: "This cannot be undone.",
      confirmLabel: "Delete",
    });
  });
});

describe("an action nothing brings back", () => {
  const FINAL: ActionNode = { ...DELETE, final: true };

  it("says so, under what it would take", () => {
    expect(asking(FINAL, [OWL], COLUMNS)).toMatchObject({
      description: "Barn Owl, Ashdown Ridge",
      warning: "This cannot be undone.",
    });
    expect(asking(FINAL, [OWL, OWL], COLUMNS).warning).toBe("This cannot be undone.");
  });

  it("leaves a description or a heading somebody wrote as it is", () => {
    const wrote = (confirmation: NonNullable<ActionNode["confirmation"]>) =>
      asking({ ...FINAL, confirmation }, [OWL], COLUMNS).warning;

    expect(wrote({ description: "Gone for good." })).toBeUndefined();
    expect(wrote({ heading: "Delete this owl?" })).toBeUndefined();
  });

  it("is not said of a delete that can be restored", () => {
    expect(asking(DELETE, [OWL], COLUMNS).warning).toBeUndefined();
  });
});
