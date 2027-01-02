/**
 * Removing a file no row holds any more.
 *
 * Asked of the table rather than assumed from the write that let go of it. A
 * replicate copies the column, so two records may name one file, and deleting
 * one of them, or giving it another picture, is not a reason to take the file
 * from the other. A mark is not a delete either, and a restored row has to find
 * what it held. Both are one question: does any row, marked or not, still hold
 * this key?
 */
import { Logger } from "@nestjs/common";
import type { DataAdapter } from "@perchjs/core";
import { findModel } from "@perchjs/core";
import type { PanelDisks } from "./storage.token.js";

const log = new Logger("PanelUploads");

/** A key a row let go of, and where a row still holding it would be. */
export interface LetGo {
  readonly disk: string;
  readonly key: string;
  readonly column: string;
  /** From the model being written to the one holding the column. */
  readonly through: readonly string[];
}

export interface UploadsOf {
  readonly data: DataAdapter;
  readonly model: string;
  readonly disks: PanelDisks;
}

/**
 * Never raises. The write has landed by now, and answering an error for a store
 * that is down would tell a reader it failed when it did not.
 */
export async function dropUnheld(
  { data, model, disks }: UploadsOf,
  entries: readonly LetGo[],
): Promise<void> {
  if (entries.length === 0) return;

  const groups = new Map<string, LetGo[]>();
  for (const entry of entries) {
    const at = JSON.stringify([entry.through, entry.column, entry.disk]);
    groups.set(at, [...(groups.get(at) ?? []), entry]);
  }

  try {
    const free: { disk: string; key: string }[] = [];
    for (const group of groups.values()) {
      const [first] = group;
      if (first === undefined) continue;
      const { disk, column, through } = first;
      const holder = modelAt(data, model, through);
      // Nobody to ask, so nothing says the file is free.
      if (holder === undefined) continue;
      const keys = group.map((entry) => entry.key);
      for (const key of await unheld(data, holder, column, keys)) {
        free.push({ disk, key });
      }
    }
    await removeKeys(free, disks);
  } catch (error) {
    log.warn(
      `A write to ${model} left files behind: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/** One call a disk, whatever number of fields named it. */
export async function removeKeys(
  entries: readonly { disk: string; key: string }[],
  disks: PanelDisks,
): Promise<void> {
  const byDisk = new Map<string, string[]>();
  for (const { disk, key } of entries) {
    byDisk.set(disk, [...(byDisk.get(disk) ?? []), key]);
  }
  await Promise.all(
    [...byDisk].map(async ([name, keys]) => {
      await disks[name]?.remove(keys);
    }),
  );
}

function modelAt(
  data: DataAdapter,
  model: string,
  through: readonly string[],
): string | undefined {
  const ir = data.ir();
  let at: string | undefined = model;
  for (const name of through) {
    if (at === undefined) return undefined;
    at = findModel(ir, at)?.relations.find((one) => one.name === name)?.targetModel;
  }
  return at;
}

/**
 * The keys no row holds any more.
 *
 * One query in the ordinary case, where nothing comes back. Asked again only
 * while something does, without the keys already found: one file held by ten
 * thousand rows would otherwise be ten thousand rows read to learn it once.
 */
async function unheld(
  data: DataAdapter,
  model: string,
  column: string,
  keys: readonly string[],
): Promise<readonly string[]> {
  const free = new Set(keys);
  while (free.size > 0) {
    const { rows } = await data.findMany({
      model,
      clauses: [{ path: column, operator: "in", value: [...free] }],
      deleted: "with",
      take: free.size,
    });
    if (rows.length === 0) break;

    const before = free.size;
    for (const row of rows) free.delete(row[column] as string);
    // An answer about none of what was asked settles nothing, and a file kept
    // for nothing costs less than one removed from under a row.
    if (free.size === before) return [];
  }
  return [...free];
}
