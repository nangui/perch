/**
 * What may stand after a button inside a field's box.
 *
 * The button reaches past the padding to the frame, so that the whole end of the
 * box is its target. That holds where it comes last. Where something follows, the
 * same reach puts the button under it: `Unsaved` was drawn over the edge of the
 * calendar's button on every date somebody had changed.
 *
 * Read from the sheet, because jsdom computes no layout and two boxes measuring
 * zero never overlap.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const SHEET = readFileSync(new URL("./atlas.css", import.meta.url), "utf8");

/** Every rule whose selectors include this one, as a single body. */
function declared(selector: string): string {
  return [...SHEET.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors = ""]) =>
      selectors
        .split(",")
        .map((one) => one.trim().replace(/\s+/g, " "))
        .includes(selector),
    )
    .map(([, , body = ""]) => body)
    .join("\n");
}

const reach = /margin-right:\s*calc\(-1 \* (var\(--[\w-]+\))\)/.exec(
  declared(".perch-control__affix--button"),
)?.[1];

it("reaches past the padding, which is what has to be given back", () => {
  expect(reach).toBeDefined();
});

it.each([
  ["a status mark", ".perch-control__affix--button + .perch-control__mark"],
  ["a suffix", ".perch-control__affix--button + .perch-control__affix--suffix"],
])("gives it back to %s", (_, selector) => {
  expect(declared(selector)).toContain(`margin-left: ${String(reach)}`);
});
