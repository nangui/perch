/**
 * A rule for a narrow window comes after the rule it undoes.
 *
 * A table that stacks on a phone undoes the table's own rules at the same
 * specificity, so order alone decides. Written the other way round the narrow
 * rule is present, right, and does nothing — every rule still saying what it
 * says. Read off the compiled sheet rather than the source, because it is the
 * order the engine writes that a browser follows.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SHEET = readFileSync(resolve("packages/ui/src/atlas.css"), "utf8");

interface Rule {
  readonly condition: string;
  readonly selector: string;
  readonly declares: ReadonlyMap<string, string>;
}

/** Every rule of the sheet, one per selector, in the order they are written. */
function rules(css: string): readonly Rule[] {
  const out: Rule[] = [];
  const open: string[] = [];
  for (const [, head = "", body, close] of css.matchAll(
    /([^{};]+)\{(?:([^{}]*)\})?|(\})/g,
  )) {
    if (close !== undefined) {
      open.pop();
      continue;
    }
    const named = head.trim().replace(/\s+/g, " ");
    if (body === undefined) {
      open.push(named);
      continue;
    }
    const declares = new Map(
      [...body.matchAll(/(?:^|;)\s*([\w-]+)\s*:\s*([^;]*)/g)].map(
        (one) => [one[1] ?? "", (one[2] ?? "").trim()] as const,
      ),
    );
    const condition = open.filter((one) => one.startsWith("@media")).join(" ");
    for (const selector of named.split(/,\s*(?![^(]*\))/)) {
      out.push({ condition, selector, declares });
    }
  }
  return out;
}

/** What a selector weighs: classes, attributes and states, then elements. */
function weight(selector: string): string {
  const bare = selector.replace(/:where\([^)]*\)/g, "");
  const elements = bare.match(/::[\w-]+|(?:^|[\s>+~])[a-z]\w*/g) ?? [];
  const classes =
    bare.replace(/::[\w-]+/g, "").match(/\.[\w-]+|\[[^\]]*\]|:(?!not|is|has)[\w-]+/g) ??
    [];
  return `${String(classes.length)},${String(elements.length)}`;
}

/** The element a selector lands on: its class without a modifier, its part. */
function lands(selector: string): string {
  const last = selector.split(/[\s>+~]+/).at(-1) ?? "";
  const named = /\.[\w-]+/.exec(last)?.[0].replace(/--[\w-]+$/, "") ?? last;
  return named + (/::[\w-]+/.exec(last)?.[0] ?? "");
}

/** Every plain rule written after a conditional one it then silently beats. */
function overruled(all: readonly Rule[]): readonly string[] {
  return all.flatMap((narrow, at) =>
    narrow.condition === ""
      ? []
      : all
          .slice(at + 1)
          .filter(
            (plain) =>
              plain.condition === "" &&
              lands(plain.selector) === lands(narrow.selector) &&
              weight(plain.selector) === weight(narrow.selector) &&
              [...plain.declares].some(
                ([name, value]) =>
                  narrow.declares.has(name) && narrow.declares.get(name) !== value,
              ),
          )
          .map((plain) => `${plain.selector} beats ${narrow.selector}`),
  );
}

describe("the compiled sheet", () => {
  it("writes a conditional rule after every plain one it undoes", () => {
    const all = rules(SHEET);
    expect(all.length).toBeGreaterThan(500);
    expect(all.filter((rule) => rule.condition !== "").length).toBeGreaterThan(30);

    expect(overruled(all)).toEqual([]);
  });

  it("would say so of one that did not", () => {
    // Otherwise the rule above passes by reading nothing.
    const wrong = `@layer components {
      @media (max-width: 40rem) { .perch-cell { text-align: right; } }
      .perch-cell--end { text-align: end; }
    }`;

    expect(overruled(rules(wrong))).toEqual([".perch-cell--end beats .perch-cell"]);
  });

  it("stacks the table before it lays a stacked cell out", () => {
    // Both reach a cell inside the same condition, so the second has to come
    // second, or the heading and the value stop sitting side by side.
    const narrow = rules(SHEET).filter(
      (rule) => rule.condition === "@media (max-width: 40rem)",
    );
    const stacks = narrow.findIndex((rule) => rule.selector === ".perch-table tbody");
    const lays = narrow.findIndex((rule) => rule.selector === ".perch-table__cell");

    expect(stacks, "nothing turns the table into a stack").toBeGreaterThan(-1);
    expect(lays, "nothing lays a stacked cell out as a row").toBeGreaterThan(stacks);
  });
});
