/**
 * What a list is narrowed to, in the words a reader chose it by.
 *
 * Read from the page the server answered with, never from what was entered: a
 * filter it declined is not at work, and a chip naming it would say it was.
 */
import type { FilterNode, SchemaNode } from "@perchjs/core";
import { headingOf } from "./heading.js";

export interface AppliedFilter {
  readonly name: string;
  readonly label: string;
  /** Its value as text: the option's label, or an end of a range. */
  readonly value: string;
}

export function appliedFilters(
  declared: readonly FilterNode[],
  values: Readonly<Record<string, string>>,
): readonly AppliedFilter[] {
  return declared.flatMap((filter) => {
    if (filter.type === "SchemaFilter" && filter.narrows !== true) return [];
    // In the order the fields are drawn in: an address carries them in its own.
    const drawn = pathsIn(filter.schema).map((path) => `${filter.name}.${path}`);
    const held = Object.entries(values)
      .filter(([key]) => belongs(key, filter.name))
      .sort(([one], [other]) => drawn.indexOf(one) - drawn.indexOf(other));
    const value = held
      .map(([key, one]) => reads(filter, key, one))
      .filter((one) => one !== "")
      .join(", ");
    if (value === "") return [];
    return [
      {
        name: filter.name,
        label: headingOf({ label: filter.label, path: filter.name }),
        value,
      },
    ];
  });
}

/** Every value but one filter's. */
export function without(
  values: Readonly<Record<string, string>>,
  name: string,
): Readonly<Record<string, string>> {
  return Object.fromEntries(
    Object.entries(values).filter(([key]) => !belongs(key, name)),
  );
}

/** A filter with a form of its own holds one value a field, under its name. */
function belongs(key: string, name: string): boolean {
  return key === name || key.startsWith(`${name}.`);
}

function reads(filter: FilterNode, key: string, value: string): string {
  if (key !== filter.name) {
    const node = fieldAt(filter.schema, key.slice(filter.name.length + 1));
    return labelIn(node?.options, value);
  }
  if (filter.type !== "DateRangeFilter" && filter.type !== "NumberRangeFilter") {
    return labelIn(filter.options, value);
  }

  // Cut at the last separator, as the server and the two boxes do.
  const at = value.lastIndexOf("..");
  if (at === -1) return value;
  const from = value.slice(0, at);
  const to = value.slice(at + 2);
  if (from === "") return to === "" ? "" : `up to ${to}`;
  return to === "" ? `from ${from}` : `${from} – ${to}`;
}

function labelIn(
  options: readonly { readonly value: unknown; readonly label: string }[] | undefined,
  value: string,
): string {
  return options?.find((one) => String(one.value) === value)?.label ?? value;
}

function pathsIn(node: SchemaNode | undefined): readonly string[] {
  if (node === undefined) return [];
  return [
    ...(node.path === undefined ? [] : [node.path]),
    ...(node.children ?? []).flatMap(pathsIn),
  ];
}

function fieldAt(node: SchemaNode | undefined, path: string): SchemaNode | undefined {
  if (node === undefined || node.path === path) return node;
  for (const child of node.children ?? []) {
    const found = fieldAt(child, path);
    if (found !== undefined) return found;
  }
  return undefined;
}
