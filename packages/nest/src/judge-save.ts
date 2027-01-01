/**
 * Whether a form may be written, and what it writes.
 *
 * One answer for the two routes that save one, a resource's and a relation
 * manager's: what the boundary admits, what the rules say, and whether the
 * record moved while the form was open. Any of them refuses, and a refusal
 * carries the tree to draw and touches nothing.
 */
import type {
  BlankField,
  DehydratedWrite,
  FieldErrors,
  FormState,
  OpenedOn,
  ResolveOptions,
  Row,
} from "@perchjs/core";
import {
  dehydrate,
  movedSince,
  openedAgain,
  serialise,
  StillUsedError,
} from "@perchjs/core";
import type { Admission } from "./admission.js";
import { admit } from "./admission.js";
import { readOpened, readState } from "./form-body.js";
import type { SaveResponse } from "./save-response.js";

/** Left alone by the reader, so the form shows what is there now. */
const TAKEN =
  "This changed while the form was open, and shows its new value now. " +
  "Look at it before saving again.";

/** Typed over by the reader, whose value would replace somebody else's. */
const KEPT =
  "This changed while the form was open. What you typed is still here, " +
  "and saving again replaces the new value.";

/** On the repeater: the row itself is no longer there to say it of. */
const STILL_USED =
  "Not saved: other records still use a row you removed. " +
  "Reload the page to see it again.";

export interface SaveRequest extends Omit<
  Admission,
  "state" | "operation" | "opened" | "standalone" | "shown"
> {
  readonly body: unknown;
  /** The record as its form is filled from it, through the host's hook. */
  readonly fill?: (record: Row) => Promise<FormState>;
}

export type Judged =
  | { readonly refused: SaveResponse }
  | {
      readonly write: DehydratedWrite;
      /** What the write leaves empty, for a caller that knows the columns. */
      readonly blanks: readonly BlankField[];
      /** The refusal, with its form to draw, for what such a caller finds. */
      readonly refuse: (errors: FieldErrors) => SaveResponse;
      /**
       * The answer to a write that failed because others still use a row this
       * form removed, and nothing for any other failure.
       *
       * Every repeater that lost a row says so where several did: which of them
       * the database meant is not something it tells.
       */
      readonly kept: (error: unknown) => SaveResponse | undefined;
      /**
       * What the form is open on once this is written.
       *
       * Reads the row again, so that a page saved twice is not told about its
       * own first save. Only for a caller that said what it opened on.
       */
      readonly reopen: (
        read: () => Promise<Row | null>,
      ) => Promise<{ readonly opened?: OpenedOn }>;
    };

export async function judgeSave(request: SaveRequest): Promise<Judged> {
  const { body, fill, ...admission } = request;
  const { schema, user, record } = request;
  const operation = record === null ? "create" : "edit";
  const given = readOpened(body);
  const filled = async (row: Row): Promise<FormState> => (await fill?.(row)) ?? row;
  // Once, however many times the form is settled below, and not at all for a
  // save that neither compares nor leaves anything out.
  let reading: Promise<FormState> | undefined;
  const shown = record === null ? undefined : () => (reading ??= filled(record));

  const options: ResolveOptions = {
    operation,
    user,
    admitted: true,
    ...given,
    ...(record === null ? {} : { record }),
  };
  const compared =
    shown === undefined || given.opened === undefined
      ? undefined
      : { opened: given.opened, shown: await shown() };

  let state = readState(body);
  let kept: readonly string[] = [];
  const taken = new Set<string>();
  const judging = {
    ...admission,
    operation,
    ...given,
    ...(shown === undefined ? {} : { shown }),
  } as const;
  let admitted = await admit({ ...judging, state });

  // Again with each value the form takes: it may show or hide other fields, and
  // what is drawn and judged has to be the form as it then stands. Every turn
  // takes a path the ones before it did not, so this ends.
  while (compared !== undefined) {
    const { tree, accepted } = admitted;
    const moved = movedSince(schema, tree, accepted, options, compared.shown);
    kept = moved.kept;
    const fresh = Object.keys(moved.taken);
    if (fresh.length === 0) break;

    for (const path of fresh) taken.add(path);
    state = { ...state, ...moved.taken };
    admitted = await admit({ ...judging, state });
  }

  const { tree } = admitted;
  // Only what the form still shows. A field hidden by a value it took is not
  // written, and nobody would see a message on it.
  const drawn = new Set(tree.nodes.flatMap((one) => (one.visible ? [one.path] : [])));
  const said = [
    ...[...taken].map((path) => [path, TAKEN] as const),
    ...kept.map((path) => [path, KEPT] as const),
  ].filter(([path]) => drawn.has(path));

  // Over what the rules say of the same field: its turn comes with the next
  // save, and this one would never be told again.
  const errors = { ...tree.errors, ...Object.fromEntries(said) };

  if (Object.keys(errors).length > 0) {
    const opened =
      compared === undefined || said.length === 0
        ? undefined
        : openedAgain(schema, tree, options, compared.shown);
    return {
      refused: {
        errors,
        ...(said.length === 0 ? {} : { moved: said.map(([path]) => path) }),
        payload: serialise({
          ...tree,
          errors,
          ...(opened === undefined ? {} : { opened }),
        }),
      },
    };
  }

  const blanks: BlankField[] = [];
  const shortened: string[] = [];
  const refuse = (found: FieldErrors): SaveResponse => ({
    errors: found,
    payload: serialise({ ...tree, errors: found }),
  });
  return {
    write: dehydrate(tree, options, blanks, shortened),
    blanks,
    refuse,
    kept: (error) =>
      error instanceof StillUsedError && shortened.length > 0
        ? refuse(Object.fromEntries(shortened.map((path) => [path, STILL_USED])))
        : undefined,
    reopen: async (read) => {
      if (compared === undefined) return {};
      try {
        const row = await read();
        if (row === null) return {};
        const now = { ...options, record: row };
        const opened = openedAgain(schema, tree, now, await filled(row));
        return opened === undefined ? {} : { opened };
      } catch {
        // The row is written, and an error here would say it is not. Without
        // new marks the worst the reader gets is a warning about their own save.
        return {};
      }
    },
  };
}
