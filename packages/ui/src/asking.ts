/**
 * The question asked before an action, where the action did not write its own.
 *
 * What the server declared always wins, word for word. What is filled in here
 * is only what it left out, from what is already on the reader's screen: the
 * name on the button, and the words the table shows of the row.
 */
import type { ActionNode, ColumnNode, Row } from "@perchjs/core";
import type { Confirmation } from "./ConfirmDialog.js";
import { graphemesOf } from "./graphemes.js";
import { readPath } from "./read-path.js";

/** The column types a row can be named by. */
const READS_TEXT = new Set(["TextColumn", "TextInputColumn"]);

/** Two, because one is often shared: several sightings are of a barn owl. */
const WORDS = 2;
const LONGEST = 60;

/**
 * What the table shows of a row that a reader would call it by.
 *
 * Text columns only. A projected row carries an avatar's address as readily as
 * a name, and a date travels as a timestamp, which is nobody's name.
 */
export function wordsOf(row: Row, columns: readonly ColumnNode[]): readonly string[] {
  const words = columns
    .filter((column) => READS_TEXT.has(column.type) && column.format === undefined)
    .map((column) => readPath(row, column.path))
    .filter((held): held is string => typeof held === "string" && held.trim() !== "");
  return [...new Set(words)];
}

/**
 * What to call an action that did not say: `ForceDeleteAction`, in words.
 *
 * One reading for the row menu, the bulk bar and every dialog. An action
 * reading `View` in the menu and `ViewAction` at the top of what it opened is
 * one name too many for a reader to reconcile.
 */
export function defaultLabel(action: ActionNode): string {
  const words = action.type.replace(/Action$/, "").replace(/([a-z])([A-Z])/g, "$1 $2");
  return words.charAt(0) + words.slice(1).toLowerCase();
}

function short(word: string): string {
  const letters = graphemesOf(word.trim());
  return letters.length <= LONGEST
    ? word.trim()
    : `${letters.slice(0, LONGEST).join("")}…`;
}

/**
 * A sentence is built around a built-in's own name and never around a label:
 * a label may be in any language, and "Supprimer this record?" is in none.
 */
function question(action: ActionNode, count: number): string {
  if (action.label !== undefined) {
    return action.label.endsWith("?") ? action.label : `${action.label}?`;
  }
  const what = count === 1 ? "this record" : `${String(count)} records`;
  return `${defaultLabel(action)} ${what}?`;
}

export function asking(
  action: ActionNode,
  rows: readonly Row[],
  columns: readonly ColumnNode[],
): Confirmation {
  const declared = action.confirmation ?? {};
  const confirmLabel = action.label ?? defaultLabel(action);
  // A heading somebody wrote is a whole question. Adding a line under it would
  // be finishing their sentence.
  if (declared.heading !== undefined) return { confirmLabel, ...declared };

  const only = rows.length === 1 ? rows[0] : undefined;
  const named =
    only === undefined
      ? ""
      : wordsOf(only, columns).slice(0, WORDS).map(short).join(", ");
  const counted =
    action.label !== undefined && rows.length > 1
      ? `${String(rows.length)} records`
      : named;
  return {
    heading: question(action, rows.length),
    ...(counted === "" ? {} : { description: counted }),
    // Not under a description somebody wrote, which says what they meant to.
    ...(action.final === true && declared.description === undefined
      ? { warning: "This cannot be undone." }
      : {}),
    confirmLabel,
    ...declared,
  };
}
