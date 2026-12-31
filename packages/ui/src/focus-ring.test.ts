/**
 * Nothing in the panel loses the mark of where the keyboard is.
 *
 * Twenty-six focusable things had no ring of their own and fell back to the
 * browser's outline — a blue ring in the middle of a panel that has a green
 * one, on a tab, on a calendar's arrow, on the button that adds an option. A
 * list of them is a list somebody forgets, so the stylesheet carries a floor
 * instead, and this holds the floor rather than the list.
 *
 * Read from the source: jsdom computes no cascade, and a rendered control would
 * vouch for any rule at all.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The compiled sheet and the door it is served through.
const STYLES = [
  readFileSync(new URL("./atlas.css", import.meta.url), "utf8"),
  readFileSync(new URL("./styles.css", import.meta.url), "utf8"),
]
  .join("\n")
  .replace(/\/\*[\s\S]*?\*\//g, "");

/** The ring token, the property a theme overrides. */
const RING = /--perch-focus-ring/;

/** Every rule, as the selectors it names and what it declares. */
function rules(): readonly (readonly [string, string])[] {
  return [...STYLES.matchAll(/(^|\n)([^{}@\n][^{}]*?)\{([^{}]*)\}/g)].map(
    (rule) => [(rule[2] ?? "").trim(), rule[3] ?? ""] as const,
  );
}

describe("the mark of where the keyboard is", () => {
  it("has a floor that reaches what no rule claimed", () => {
    const floor = rules().find(
      ([named]) => named.includes(":where(") && named.includes(":focus-visible"),
    );

    expect(floor, "nothing catches a control with no ring of its own").toBeDefined();
    expect(floor?.[1]).toMatch(new RegExp(`box-shadow: var\\(${RING.source}\\)`));
    // `:where` and nothing else, so a rule wanting a border colour with its ring
    // still wins. A floor that overrode them would be a ceiling.
    expect(floor?.[0].startsWith(":where(")).toBe(true);
  });

  it("reaches a dialog and a popover, which are drawn outside the shell", () => {
    const floor = rules().find(([named]) => named.includes(":focus-visible"));

    // Matched on the class prefix rather than under `.perch-shell`: a portal
    // puts its content against the body, where a descendant selector rooted at
    // the shell would never find it.
    expect(floor?.[0]).toContain('[class^="perch-"]');
    expect(floor?.[0]).not.toContain(".perch-shell ");
  });

  it("never overrides the floor with a shadow of its own", () => {
    // The floor only reaches what nothing else claimed. A rule that quiets the
    // browser's outline and puts some other `box-shadow` in its place claims
    // the property and loses the mark — which a rule quieting the outline and
    // saying nothing about shadows does not, since the floor still draws it.
    const claimed = rules()
      .filter(([named]) => named.includes(":focus"))
      .filter(([, body]) => /(?:^|;)\s*box-shadow:/m.test(body))
      .filter(([, body]) => !RING.test(body))
      .map(([named]) => named);

    expect(claimed).toEqual([]);
  });

  it("quiets the ring on a menu's item only where its ground marks the keyboard", () => {
    // A row menu's item drops the ring because the ground under the item the
    // arrow keys are on already says where they are. Without that ground the
    // keyboard would move through a menu that never shows it moved.
    const all = rules();
    const item = all.find(
      ([named]) => named === ".perch-row-actions__menu .perch-table__action",
    );
    const highlighted = all.find(
      ([named]) =>
        named === ".perch-row-actions__menu .perch-table__action[data-highlighted]",
    );

    expect(item?.[1]).toMatch(/box-shadow: none/);
    expect(highlighted?.[1]).toMatch(/background-color: var\(--perch-surface-muted\)/);
  });

  it("draws one ring round a box a reader types into, the box's", () => {
    // Measured on a phone: the floor reached the input inside a control as
    // well as the control, and a square ring inside a rounded one left two
    // straight strokes standing in every focused field.
    const all = rules();
    for (const [box, inner] of [
      [".perch-control", ".perch-control__input"],
      [".perch-textarea", ".perch-textarea__input"],
      [".perch-markdown", ".perch-markdown__box"],
      [".perch-rich", ".perch-rich__page"],
      [".perch-search", ".perch-search__input"],
    ] as const) {
      const lit = all.find(([named]) => named === `${box}:focus-within`);
      expect(lit?.[1], `${box} draws no ring of its own`).toMatch(RING);

      const quiet = all.find(([named]) =>
        named.split(",").some((one) => one.trim() === `${box} ${inner}`),
      );
      expect(quiet?.[1], `${inner} keeps the floor's ring`).toMatch(/box-shadow: none/);
    }
  });
});
