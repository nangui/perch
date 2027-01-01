/**
 * @vitest-environment jsdom
 *
 * Going back to no choice at all.
 *
 * A list offers its options and nothing else, so an optional relation that had
 * been set once could be changed and never emptied. Asked of the renderer,
 * which is where what the server says of a field meets the control.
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
  const element = Element.prototype as unknown as Record<string, unknown>;
  element["hasPointerCapture"] = () => false;
  element["setPointerCapture"] = () => undefined;
  element["releasePointerCapture"] = () => undefined;
  element["scrollIntoView"] = () => undefined;
});
afterEach(cleanup);

const COUNTRY: SchemaNode = {
  id: "countryId",
  type: "Select",
  path: "countryId",
  label: "Country",
  options: [
    { value: 2, label: "Portugal" },
    { value: 7, label: "Ghana" },
  ],
};

/** A form of one field, which keeps what it is told the way the real one does. */
function draw(
  over: Partial<SchemaNode> = {},
  held: unknown = 7,
): ReturnType<typeof vi.fn> {
  const changes = vi.fn();
  function Form(): ReactNode {
    const [value, setValue] = useState(held);
    return (
      <SchemaRenderer
        payload={{
          schema: { id: "0", type: "Schema", children: [{ ...COUNTRY, ...over }] },
          state: { countryId: value },
          errors: {},
        }}
        onChange={(path, next) => {
          changes(path, next);
          setValue(next);
        }}
        searchOptions={() => Promise.resolve([])}
      />
    );
  }
  render(<Form />);
  return changes;
}

const clear = (): HTMLElement | null =>
  screen.queryByRole("button", { name: "Clear country" });
const press = (): void => {
  const button = clear();
  if (button === null) throw new Error("nothing clears this field");
  fireEvent.click(button);
};

describe.each([
  ["a plain list", {}],
  ["a list that is searched", { props: { searchable: true } }],
])("%s", (_, over) => {
  it("goes back to nothing chosen, and then offers nothing to clear", () => {
    const changes = draw(over);
    press();

    // Null and not "": a column of keys holds no empty text.
    expect(changes.mock.calls).toEqual([["countryId", null]]);
    expect(screen.queryByText("Ghana")).toBeNull();
    expect(screen.getByText("Select…")).toBeDefined();
    expect(clear()).toBeNull();
  });

  it("leaves the keyboard on the field, since the button is gone", () => {
    draw(over);
    press();
    expect(document.activeElement?.className).toContain("perch-control");
  });

  it.each<[string, Partial<SchemaNode>, unknown]>([
    ["nothing is chosen", {}, null],
    ["it was emptied already", {}, ""],
    ["an answer is required", { required: true }, 7],
    ["it is disabled", { disabled: true }, 7],
    ["it is read only", { readOnly: true }, 7],
  ])("does not offer it where %s", (_why, more, held) => {
    draw({ ...over, ...more }, held);
    expect(clear()).toBeNull();
  });
});

it("takes the same choice again after clearing it", () => {
  const changes = draw();
  press();

  fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
  const again = screen.getByRole("option", { name: /Ghana/ });
  fireEvent.keyDown(again, { key: "Enter" });

  expect(changes.mock.calls).toEqual([
    ["countryId", null],
    ["countryId", "7"],
  ]);
});
