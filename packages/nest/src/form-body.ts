/**
 * The state a write request carries.
 *
 * Read here rather than in each controller so that "what a body has to look
 * like" is one answer. Nothing beyond the shape is judged: `admit` is what
 * decides which of these paths the schema will accept.
 */
import { NotFoundException } from "@nestjs/common";
import type { FormState, OpenedOn } from "@perchjs/core";

export function readState(body: unknown): FormState {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new NotFoundException();
  }
  const { state } = body as Record<string, unknown>;
  if (typeof state !== "object" || state === null || Array.isArray(state)) {
    throw new NotFoundException();
  }
  return state as FormState;
}

/**
 * What the form was opened on, as an option to spread.
 *
 * Not refused when it is malformed. Left out, a save deletes no row and
 * compares no value, which is the answer for a caller that does not know to
 * send it.
 */
export function readOpened(body: unknown): { readonly opened?: OpenedOn } {
  const held = entriesOf(body).find(([name]) => name === "opened")?.[1];
  if (entriesOf(held).length === 0) return {};

  const { rows, marks } = held as { rows?: unknown; marks?: unknown };
  return {
    opened: {
      rows: Object.fromEntries(
        entriesOf(rows).filter(
          (one): one is [string, string[]] =>
            Array.isArray(one[1]) && one[1].every((key) => typeof key === "string"),
        ),
      ),
      marks: Object.fromEntries(
        entriesOf(marks).filter(
          (one): one is [string, string] => typeof one[1] === "string",
        ),
      ),
    },
  };
}

/** What an object holds, and nothing for anything that is not one. */
function entriesOf(value: unknown): readonly [string, unknown][] {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.entries(value)
    : [];
}
