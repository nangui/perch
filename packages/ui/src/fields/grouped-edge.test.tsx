/**
 * @vitest-environment jsdom
 *
 * The far corners of a joined group, once somebody has changed it.
 *
 * `Unsaved` is drawn after the last choice and inside the group, so a rule that
 * looked for the last child found the mark, and the block went square at one
 * end until the page was saved. Read from the sheet, and asked of the page.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ToggleButtons } from "./ToggleButtons.js";

const SHEET = readFileSync(join(import.meta.dirname, "..", "atlas.css"), "utf8");

/** The selector that rounds the far end, as the sheet has it. */
const rounds = [...SHEET.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter(
    ([, selector = "", body = ""]) =>
      selector.includes("perch-toggles") && body.includes("border-end-end-radius"),
  )
  .map(([, selector = ""]) => selector.trim());

afterEach(cleanup);

it.each(["rest", "draft", "inFlight"] as const)("are round at %s", (lifecycle) => {
  expect(rounds).toHaveLength(1);
  render(
    <ToggleButtons
      value="a"
      onValueChange={() => undefined}
      options={[
        { value: "a", label: "Read" },
        { value: "b", label: "Admin" },
      ]}
      status={{ lifecycle }}
      binding={{
        id: "x",
        "aria-describedby": "y",
        "aria-invalid": false,
        "aria-required": false,
        disabled: false,
        readOnly: false,
      }}
      label="Access"
      grouped
    />,
  );

  expect([...document.querySelectorAll(rounds[0] ?? "")]).toEqual([
    screen.getByText("Admin"),
  ]);
});
