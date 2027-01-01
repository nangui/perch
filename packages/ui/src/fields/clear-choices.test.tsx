/**
 * @vitest-environment jsdom
 *
 * Going back to no choice, on the fields that draw every choice.
 *
 * A radio cannot be unpressed, so an optional question answered by mistake kept
 * an answer for good. A list of several could be emptied one line at a time.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { SchemaNode } from "@perchjs/core";
import { resetRegistry } from "../registry.js";
import { registerBuiltInComponents } from "../renderers.js";
import { SchemaRenderer } from "../SchemaRenderer.js";

beforeAll(() => {
  resetRegistry();
  registerBuiltInComponents();
});
afterEach(cleanup);

const OPTIONS = [
  { value: 2, label: "Draft" },
  { value: 7, label: "Live" },
];

function draw(over: Partial<SchemaNode>, held: unknown): ReturnType<typeof vi.fn> {
  const changes = vi.fn();
  const node: SchemaNode = {
    id: "status",
    type: "Radio",
    path: "status",
    label: "Status",
    options: OPTIONS,
    ...over,
  };
  function Form(): ReactNode {
    const [value, setValue] = useState(held);
    return (
      <SchemaRenderer
        payload={{
          schema: { id: "0", type: "Schema", children: [node] },
          state: { status: value },
          errors: {},
        }}
        onChange={(path, next) => {
          changes(path, next);
          setValue(next);
        }}
      />
    );
  }
  render(<Form />);
  return changes;
}

const clear = (): HTMLElement | null =>
  screen.queryByRole("button", { name: "Clear status" });
const press = (): void => {
  const button = clear();
  if (button === null) throw new Error("nothing clears this field");
  fireEvent.click(button);
};

describe.each(["Radio", "ToggleButtons"])("%s", (type) => {
  const chosen = (): readonly HTMLInputElement[] =>
    screen.getAllByRole<HTMLInputElement>("radio").filter((one) => one.checked);

  it("goes back to nothing chosen, and then offers nothing to clear", () => {
    const changes = draw({ type }, 7);
    press();

    expect(changes.mock.calls).toEqual([["status", null]]);
    expect(chosen()).toEqual([]);
    expect(clear()).toBeNull();
  });

  it("takes the same choice again after clearing it", () => {
    const changes = draw({ type }, 7);
    press();
    fireEvent.click(screen.getByRole("radio", { name: "Live" }));

    expect(changes.mock.calls.at(-1)).toEqual(["status", "7"]);
    expect(chosen()).toHaveLength(1);
  });

  it("leaves the keyboard on a choice that can be made", () => {
    const [draft, live] = OPTIONS;
    draw({ type, options: [{ ...draft!, disabled: true }, live!] }, 7);
    press();

    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Live" }));
  });
});

describe("a list of several", () => {
  const several = { type: "Select", props: { multiple: true } };

  it("is emptied at once, and holds an empty list", () => {
    const changes = draw(several, [2, 7]);
    press();

    expect(changes.mock.calls).toEqual([["status", []]]);
    expect(screen.getByText("Select…")).toBeDefined();
    expect(clear()).toBeNull();
    expect(document.activeElement?.className).toContain("perch-control");
  });
});

describe.each<[string, Partial<SchemaNode>, unknown]>([
  ["Radio", { type: "Radio" }, 7],
  ["ToggleButtons", { type: "ToggleButtons" }, 7],
  ["a list of several", { type: "Select", props: { multiple: true } }, [7]],
])("%s offers no way to clear it", (_name, node, held) => {
  it.each<[string, Partial<SchemaNode>, unknown]>([
    ["nothing is chosen", {}, null],
    ["an answer is required", { required: true }, held],
    ["it is disabled", { disabled: true }, held],
    ["it is read only", { readOnly: true }, held],
  ])("where %s", (_why, more, value) => {
    draw({ ...node, ...more }, value);
    expect(clear()).toBeNull();
  });
});
