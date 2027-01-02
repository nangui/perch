/**
 * Whose hooks a row written from a tab goes through.
 *
 * They follow the model and not the screen, as the two around a delete do: an
 * order edited under its customer is still an order, and the resource that
 * says how orders are written is the one for orders. The parent's hooks are
 * about the parent.
 *
 * Permission is another question, and stays with the manager.
 */
import type { PanelResource, ResourceMetadata } from "./resource.js";
import { resourceMetadata } from "./resource.js";

interface Standing {
  readonly metadata: ResourceMetadata;
  readonly instance: PanelResource;
}

export interface ChildHooks<T extends Standing> {
  /** Shapes the row and writes it. Absent where no resource stands for it. */
  readonly writer?: T;
  /** The others for the same model, which are told of it and no more. */
  readonly others: readonly T[];
}

/** What only one resource can do to a row: two would each undo the other. */
const WRITING = [
  "mutateFormDataBeforeFill",
  "mutateFormDataBeforeCreate",
  "mutateFormDataBeforeSave",
  "handleRecordCreation",
  "handleRecordUpdate",
] as const;

/** The resources with a say in how a row is written. */
export function writersAmong<T extends Standing>(standing: readonly T[]): readonly T[] {
  return standing.filter(({ instance }) =>
    WRITING.some((hook) => instance[hook] !== undefined),
  );
}

/** The one a manager names, by its address: an instance may be a stand-in. */
export function namedAmong<T extends Standing>(
  standing: readonly T[],
  named: unknown,
): T | undefined {
  const slug = resourceMetadata(named)?.slug;
  return standing.find((one) => one.metadata.slug === slug);
}

/**
 * Which resource writes, among those standing for the row's model.
 *
 * Several that would each write it are refused when the application starts,
 * unless the manager names one. So the first is the only one here.
 */
export function childHooks<T extends Standing>(
  standing: readonly T[],
  named: unknown,
): ChildHooks<T> {
  const writer =
    named === undefined
      ? (writersAmong(standing)[0] ?? standing[0])
      : namedAmong(standing, named);
  return {
    ...(writer === undefined ? {} : { writer }),
    others: standing.filter((one) => one !== writer),
  };
}
