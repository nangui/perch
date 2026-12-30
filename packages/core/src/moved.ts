/**
 * What somebody else wrote while a form was open.
 *
 * Three values are compared for each field: the one the form was given, by its
 * mark, the one the record holds now, and the one that was sent. Nothing is
 * decided about the write here. The caller refuses it, once, and answers with
 * new marks.
 */
import type { Component } from "./component.js";
import { mark } from "./mark.js";
import type { FormState, OpenedOn, ResolveOptions, ResolveResult } from "./resolve.js";
import { asOpened, standing } from "./resolve.js";

export interface Moved {
  /** Left alone by the reader: what the form shows from now on, by path. */
  readonly taken: FormState;
  /** Typed over by the reader, whose own value stays. */
  readonly kept: readonly string[];
}

/**
 * @param sent What was admitted. A field that is not in it is not written.
 * @param shown The record as the form would be filled from it now.
 */
export function movedSince(
  root: Component,
  tree: ResolveResult,
  sent: FormState,
  options: ResolveOptions,
  shown: FormState,
): Moved {
  const taken: Record<string, unknown> = {};
  const kept: string[] = [];
  const marks = options.opened?.marks ?? {};

  for (const [path, now] of standing(
    root,
    tree.nodes,
    asOpened(root, shown, options),
    options,
  )) {
    // No mark is a script, or a field that was not on the form when it opened.
    if (!Object.hasOwn(marks, path) || !Object.hasOwn(sent, path)) continue;
    if (marks[path] === now.mark) continue;

    const held = mark(tree.state[path]);
    if (held === now.mark) continue;
    if (held === marks[path]) taken[path] = now.value;
    else kept.push(path);
  }
  return { taken, kept };
}

/**
 * What the form is open on from here, for the next save to give back.
 *
 * The rows are the ones it said, since no other was shown. A field the form
 * hides for now keeps the mark it had: shown again, it holds the same value.
 */
export function openedAgain(
  root: Component,
  tree: ResolveResult,
  options: ResolveOptions,
  shown: FormState,
): OpenedOn | undefined {
  const { opened } = options;
  if (opened === undefined) return undefined;

  const seen = new Set(tree.nodes.flatMap((node) => (node.visible ? [node.path] : [])));
  const now = standing(root, tree.nodes, asOpened(root, shown, options), options);
  return {
    rows: opened.rows,
    marks: Object.fromEntries([
      ...Object.entries(opened.marks).filter(([path]) => !seen.has(path)),
      ...[...now].map(([path, one]) => [path, one.mark] as const),
    ]),
  };
}
