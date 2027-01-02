import type { Row } from "@perchjs/core";
import type { RegisteredResource } from "./resource-registry.js";

/**
 * The row as the form should open on it.
 *
 * Copied before it is handed over, so a hook that writes to what it was given
 * cannot reach the record the policies and the relation managers are reading.
 */
export async function filled(
  resource: RegisteredResource | undefined,
  record: Row,
): Promise<Record<string, unknown>> {
  const fill = resource?.instance.mutateFormDataBeforeFill?.bind(resource.instance);
  return fill === undefined ? record : await fill({ ...record });
}
