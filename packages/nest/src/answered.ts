import type { FormState, SchemaPayload } from "@perchjs/core";
import { openedSince, resolveSchema, serialise } from "@perchjs/core";
import type { Admission } from "./admission.js";
import { admit, resolving } from "./admission.js";

/**
 * What a round trip answers: the form as it stands for the state that was sent.
 *
 * Resolved from the settled state rather than from what was admitted. A default
 * and a value read from the record are in the first and not in the second, and a
 * field that has just appeared would show neither.
 */
export async function answered(
  request: Admission,
  dirtyPath: string | undefined,
): Promise<SchemaPayload> {
  const { accepted, unsent, tree } = await admit(request);
  const options = {
    ...resolving(request),
    unsent,
    ...(dirtyPath === undefined ? {} : { dirtyPath }),
  };
  const next = await resolveSchema(request.schema, tree.state, {
    ...options,
    previous: tree,
  });
  return serialise({ ...next, ...opening(request, next, accepted, options) });
}

function opening(
  request: Admission,
  next: Awaited<ReturnType<typeof resolveSchema>>,
  accepted: FormState,
  options: ReturnType<typeof resolving>,
): Pick<SchemaPayload, "opened"> {
  // Only a form that is saved over its record has anything to give back.
  if (request.shown === undefined) return {};
  const opened = openedSince(request.schema, next, accepted, options);
  return opened === undefined ? {} : { opened };
}
