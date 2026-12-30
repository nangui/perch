/**
 * A component names what a thing is, and the stylesheet says how it looks.
 *
 * Tailwind writes the stylesheet, so its utilities work in a component too, and
 * the first one there would look right. It would also be a rule no reader can
 * reach: `.perch-input` can be overridden and `flex h-9 w-full` cannot. So a
 * class in the markup is the panel's own or it is not there.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const HERE = import.meta.dirname;

const SOURCES = readdirSync(HERE, { recursive: true, encoding: "utf8" })
  .filter((name) => /\.tsx?$/.test(name) && !name.includes(".test."))
  .map((name) => ({ name, text: readFileSync(join(HERE, name), "utf8") }));

/**
 * Every class a source writes down, a computed part standing as `…`.
 *
 * The value of a `className`, whether a string, a template or an expression
 * holding some; and of any constant whose name says it is one.
 */
function classes(text: string): readonly string[] {
  const values: string[] = [];
  for (const found of text.matchAll(/\bclass(?:Name)?=(?:"([^"]*)"|\{)/g)) {
    if (found[1] !== undefined) {
      values.push(found[1]);
      continue;
    }
    let depth = 1;
    let at = found.index + found[0].length;
    const from = at;
    for (; depth > 0 && at < text.length; at += 1) {
      if (text[at] === "{") depth += 1;
      if (text[at] === "}") depth -= 1;
    }
    const expression = text.slice(from, at - 1).replace(/\$\{[^{}]*\}/g, "…");
    for (const [, , quoted] of expression.matchAll(/(["'`])((?:(?!\1)[^\\])*)\1/g)) {
      // Compared against rather than worn: `kind === "error" ? …`.
      if (quoted === undefined || isCompared(expression, quoted)) continue;
      values.push(quoted);
    }
  }
  return values.flatMap((value) => value.split(/\s+/)).filter((one) => one !== "");
}

function isCompared(expression: string, quoted: string): boolean {
  return ["=== ", "!== "].some((sign) => expression.includes(`${sign}"${quoted}"`));
}

const FOREIGN = (one: string): boolean => !/^(?:perch-|…)/.test(one);

describe("a class in the markup", () => {
  it("is one of the panel's own", () => {
    const foreign = SOURCES.flatMap(({ name, text }) =>
      classes(text)
        .filter(FOREIGN)
        .map((one) => `${name}: ${one}`),
    );

    expect(
      foreign,
      "a utility belongs in `styles/`, under a class a reader can override",
    ).toEqual([]);
  });

  it("was looked for where classes are written, and would be found", () => {
    expect(SOURCES.flatMap(({ text }) => classes(text)).length).toBeGreaterThan(200);
    expect(
      classes(
        '<p className="flex perch-a" /><p className={on ? `perch-b ${x} p-4` : "mt-2"} />',
      ).filter(FOREIGN),
    ).toEqual(["flex", "p-4", "mt-2"]);
  });
});
