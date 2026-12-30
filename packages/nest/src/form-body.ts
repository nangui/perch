/**
 * The state a write request carries.
 *
 * Read here rather than in each controller so that "what a body has to look
 * like" is one answer. Nothing beyond the shape is judged: `admit` is what
 * decides which of these paths the schema will accept.
 */
import { NotFoundException } from "@nestjs/common";
import type { FormState, OpenedRows } from "@perchjs/core";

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
 * The rows the form was opened on, as an option to spread.
 *
 * Not refused when it is malformed: left out, a save deletes nothing, which is
 * the answer for a caller that does not know to send it.
 */
export function readOpened(body: unknown): { readonly opened?: OpenedRows } {
  const held = (body as { opened?: unknown } | null)?.opened;
  if (typeof held !== "object" || held === null || Array.isArray(held)) return {};

  const rows = Object.entries(held).filter((one): one is [string, string[]] => {
    const keys: unknown = one[1];
    return Array.isArray(keys) && keys.every((key) => typeof key === "string");
  });
  return { opened: Object.fromEntries(rows) };
}
