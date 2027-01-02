/**
 * @vitest-environment jsdom
 *
 * The list a choice opens, in the form and above a table.
 *
 * Two controls open one, and the ceiling that keeps it in the window is a rule
 * on a class. A control drawing its list some other way would have no ceiling
 * and say nothing, until somebody had more rows than a screen holds.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Select } from "./fields/Select.js";
import { REST } from "./field-state.js";
import { ListSelect } from "./ListSelect.js";

beforeAll(() => {
  const element = Element.prototype as unknown as Record<string, unknown>;
  element["hasPointerCapture"] = () => false;
  element["setPointerCapture"] = () => undefined;
  element["releasePointerCapture"] = () => undefined;
  element["scrollIntoView"] = () => undefined;
});

afterEach(cleanup);

const OPTIONS = Array.from({ length: 50 }, (_, at) => ({
  value: String(at),
  label: `Product ${String(at)}`,
}));

const BINDING = {
  id: "product",
  "aria-describedby": "product-hint",
  "aria-invalid": false,
  "aria-required": false,
  disabled: false,
  readOnly: false,
} as const;

const CONTROLS: readonly (readonly [string, () => ReactNode])[] = [
  [
    "a field",
    () => (
      <Select
        value={null}
        onValueChange={vi.fn()}
        options={OPTIONS}
        status={REST}
        binding={BINDING}
      />
    ),
  ],
  [
    "a filter",
    () => (
      <>
        <span id="name">Product</span>
        <ListSelect
          value=""
          none="Any"
          options={OPTIONS}
          onValueChange={vi.fn()}
          labelledBy="name"
        />
      </>
    ),
  ],
];

describe.each(CONTROLS)("the list of %s", (_, control) => {
  it("is the one with a ceiling", () => {
    render(control());
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });

    expect(screen.getByRole("listbox").className).toContain("perch-select__list");
    expect(screen.getByRole("option", { name: "Product 49" })).toBeTruthy();
  });
});
