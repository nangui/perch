/**
 * The trust boundary, shared by every route that accepts state.
 *
 * It lives here rather than in a controller because `/state` and the save routes
 * must confront a payload in exactly the same way. Two copies would drift, and
 * the one that drifted would be the one that writes.
 *
 * A field is admitted only if the tree resolved from the values already admitted
 * says it may be. Nothing the client sent ever decides its own fate, so a hidden
 * field can be unlocked only by one that is itself editable — and the chain
 * starts from the record, which the client never touched.
 */
import type {
  FormState,
  OpenedOn,
  Operation,
  ResolveOptions,
  ResolveResult,
  Row,
  Schema,
} from "@perchjs/core";
import {
  acceptsClientState,
  Field,
  Repeater,
  resolveSchema,
  sanitize,
} from "@perchjs/core";
import type { OptionLoader } from "./relationship-options.js";
import type { TakenFinder } from "./unique-values.js";

/** Same bound as the resolution cycle, and the same posture past it. */
const MAX_PASSES = 5;

/**
 * Gates that contradict each other never settle: two fields each visible only
 * while the other is empty admit both, then neither, then both again. Stopping
 * at the bound would answer with whichever set the last pass happened to
 * produce, so it fails instead. The message stays server-side — Nest answers a
 * plain 500 — because it names fields.
 */
export class AdmissionCycleError extends Error {
  readonly paths: readonly string[];

  constructor(paths: readonly string[]) {
    super(
      `Client state did not settle after ${String(MAX_PASSES)} passes. ` +
        `Fields still changing: ${paths.join(", ")}.`,
    );
    this.name = "AdmissionCycleError";
    this.paths = paths;
  }
}

export interface Admission {
  readonly schema: Schema;
  readonly state: FormState;
  readonly operation: Operation;
  readonly user: unknown;
  readonly record: Row | null;
  /** A form about the record that a handler of its own receives. */
  readonly standalone?: true;
  /**
   * The record as this form is filled from it, for what nobody sent.
   *
   * A field that was hidden a moment ago was never given to the browser, and
   * what the browser says of a locked one is refused. Without this both are
   * blank, and a required one blocks a form its reader cannot fix. Given only
   * where the form is the record's own.
   */
  readonly shown?: () => Promise<FormState>;
  /** What a save says its form was opened on. Judged against the record. */
  readonly opened?: OpenedOn;
  /**
   * Loads what a `.relationship()` declares. Admission itself does not need
   * options — neither stage 5 nor validation consults them — but the tree it
   * returns is what a refused save renders, and a dropdown that empties every
   * time a form comes back with an error is worse than the error.
   */
  readonly loadOptions?: OptionLoader;
  /**
   * Answers `.unique()`. Only a form about to be written asks: a round trip
   * while somebody types writes nothing.
   */
  readonly findTaken?: TakenFinder;
  /** Says what a column could not hold. Asked where the one above is. */
  readonly misfit?: ResolveOptions["misfit"];
  /** Resolves a stored key to an address. Same reason as the loader above. */
  readonly fileUrl?: ResolveOptions["fileUrl"];
}

export interface Admitted {
  /** What survived the boundary. */
  readonly accepted: FormState;
  /** What the form shows from the record, and no client had a say in. */
  readonly unsent: FormState;
  /** The tree resolved from it — already validated, ready to dehydrate. */
  readonly tree: ResolveResult;
}

/**
 * The options every resolution of this form carries.
 *
 * The same principal and the same record each time. A tree resolved without
 * them decides visibility for nobody, about nothing, and admits a field
 * reserved for somebody.
 */
export function resolving(request: Admission): ResolveOptions {
  return {
    operation: request.operation,
    user: request.user,
    admitted: true as const,
    ...(request.standalone === undefined ? {} : { standalone: request.standalone }),
    ...(request.opened === undefined ? {} : { opened: request.opened }),
    ...(request.record === null ? {} : { record: request.record }),
    ...(request.loadOptions === undefined ? {} : { loadOptions: request.loadOptions }),
    ...(request.findTaken === undefined ? {} : { findTaken: request.findTaken }),
    ...(request.misfit === undefined ? {} : { misfit: request.misfit }),
    ...(request.fileUrl === undefined ? {} : { fileUrl: request.fileUrl }),
  };
}

/**
 * What a client sent settles first, and only then is a gap filled.
 *
 * The other way round, a value the reader's own answers have hidden would be
 * read back from the record and go on deciding what else is shown. Filling one
 * may show or unlock another, and what was sent is judged again from nothing
 * against the form as it then stands.
 */
export async function admit(request: Admission): Promise<Admitted> {
  const left = new Set<string>();
  let unsent: FormState = {};

  for (;;) {
    const settled = await settle(request, { ...resolving(request), unsent });
    const next = await missing(request, settled, unsent, left);
    if (sameKeys(next, unsent)) return { ...settled, unsent };

    // A path goes in once and comes out once, so this ends.
    for (const path of Object.keys(unsent)) if (!(path in next)) left.add(path);
    unsent = next;
  }
}

async function settle(
  request: Admission,
  options: ResolveOptions,
): Promise<Omit<Admitted, "unsent">> {
  let accepted: FormState = {};
  let tree = await resolveSchema(request.schema, accepted, options);

  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    const clean = sanitize(tree, request.state);
    if (sameKeys(clean.state, accepted)) return { accepted, tree };

    accepted = clean.state;
    tree = await resolveSchema(request.schema, accepted, options);
  }

  throw new AdmissionCycleError(
    unsettled(sanitize(tree, request.state).state, accepted),
  );
}

/**
 * The visible fields no client answered for, with what the record says of each.
 *
 * Sent and turned away for its shape is not one of them: the reader did answer,
 * and showing the old value would say the new one had not been typed.
 */
async function missing(
  { shown, state }: Admission,
  { accepted, tree }: Omit<Admitted, "unsent">,
  unsent: FormState,
  left: ReadonlySet<string>,
): Promise<FormState> {
  if (shown === undefined) return {};
  const paths = tree.nodes.flatMap((node) => {
    const { component: field, path, visible } = node;
    if (!(field instanceof Field) || path === "" || !visible) return [];
    // A repeater's rows are read by the resolution itself.
    if (!field.acceptsClient || field.withholdsStored) return [];
    if (field instanceof Repeater) return [];
    if (path in accepted || left.has(path)) return [];
    return path in state && acceptsClientState(node) ? [] : [path];
  });
  if (paths.length === 0) return {};

  const record = await shown();
  return Object.fromEntries(
    paths.flatMap((path) => {
      if (path in unsent) return [[path, unsent[path]]];
      return Object.hasOwn(record, path) ? [[path, record[path]]] : [];
    }),
  );
}

/** The paths one more pass would have changed its mind about. */
function unsettled(next: FormState, accepted: FormState): string[] {
  const keys = new Set([...Object.keys(next), ...Object.keys(accepted)]);
  return [...keys].filter((key) => key in next !== key in accepted);
}

function sameKeys(a: FormState, b: FormState): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => key in b);
}
