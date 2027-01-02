/**
 * What a form's boxes look like when something is wrong with one, and what they
 * are drawn on.
 *
 * Read from the sheet, because jsdom computes no cascade layer: a rendered
 * field would vouch for any rule at all.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const SHEET = readFileSync(new URL("./atlas.css", import.meta.url), "utf8");

/** What the rule naming exactly this selector declares. */
function declared(selector: string): string {
  const rule = [...SHEET.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((found) =>
    (found[1] ?? "").split(",").some((one) => one.trim() === selector),
  );
  return rule?.[2] ?? "";
}

describe("a box the server refused", () => {
  // The two editors drew the message under a frame that said nothing: on a long
  // form the red line was there and the eye had no box to go to.
  it.each([
    ".perch-control",
    ".perch-textarea",
    ".perch-code",
    ".perch-rich",
    ".perch-markdown",
  ])("%s is outlined in the danger colour", (box) => {
    expect(declared(`${box}[data-invalid="true"]`)).toContain(
      "border-color: var(--perch-danger)",
    );
  });
});

describe("a set of tabs beside a form's sections", () => {
  const TABS =
    ".perch-shell__main .perch-layout--schema:has(.perch-layout--section) > .perch-layout__body > .perch-layout--tabs";

  it("stands on a card, as each section does", () => {
    // Its fields lay on the page's own ground between two cards.
    expect(declared(TABS)).toContain("background-color: var(--perch-surface)");
    expect(declared(TABS)).toContain("border: 1px solid var(--perch-border)");
  });
});

describe("a box with nothing in it", () => {
  it("is drawn on the surface of one that holds something", () => {
    // On the grey of a field nobody may use, with a dashed edge besides, an
    // empty colour read as one that could not be picked.
    const empty = declared('.perch-control[data-empty="true"]');

    expect(empty).toContain("color:");
    expect(empty).not.toMatch(/background|border/);
  });
});
