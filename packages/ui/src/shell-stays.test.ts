/**
 * The menu and the bar stay where they are while the page moves.
 *
 * A list of twenty-five rows is taller than a window, and the menu left with
 * the rows: a reader at the foot of a table had to come all the way back up to
 * go anywhere else. Read from the sheet, because jsdom lays nothing out.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const STYLES = readFileSync(new URL("./atlas.css", import.meta.url), "utf8");

/** Every rule the wide condition holds, by selector. */
function wide(selector: string): string {
  const found: string[] = [];
  for (const block of STYLES.split(/@media screen and |@media /).slice(1)) {
    if (!/^\(min-width: 40\.0625rem\)/.test(block)) continue;
    const at = block.indexOf(`\n    ${selector} {`);
    if (at !== -1) found.push(block.slice(at, block.indexOf("}", at)));
  }
  return found.join("\n");
}

describe("the shell while the page scrolls", () => {
  it("keeps the menu in the window, and scrolls a long one on its own", () => {
    const nav = wide(".perch-nav");
    expect(nav).toContain("position: sticky");
    expect(nav).toContain("height: 100dvh");
    // The links and not the column: the panel's name and the reader's stay at
    // its two ends however long the list between them is.
    expect(wide(".perch-nav__groups")).toContain("overflow-y: auto");
  });

  it("keeps the bar at the top, beside the menu and not over it", () => {
    expect(wide(".perch-topbar")).toContain("position: sticky");
  });

  it("takes the menu away where it was folded, and only where it is a column", () => {
    // On a phone the menu has a fold of its own, and one put away at a desk
    // must not be missing there.
    expect(wide('.perch-nav[data-folded="true"]')).toContain("display: none");
    expect(STYLES.split('[data-folded="true"]')).toHaveLength(2);
  });

  it("never leaves what the keyboard reached under the bar", () => {
    expect(wide("html:has(.perch-topbar)")).toContain("scroll-padding-top");
  });

  it("lets both go on a phone, where they would take the page's room", () => {
    const plain = /\n {2}\.perch-nav \{([^}]*)\}/.exec(STYLES)?.[1] ?? "";
    expect(plain).not.toBe("");
    expect(plain).not.toContain("sticky");
  });
});
