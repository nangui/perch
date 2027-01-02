/**
 * The files a deleted row was the only one pointing at.
 *
 * The key was in the row, so once the row is gone nothing can name the file
 * again: the sweep reads the staging prefix and nothing else. Whoever takes the
 * row away takes its attachments with it, or they stay in the store for good.
 *
 * Asked of the table after the delete rather than assumed from it. A mark is
 * not a delete, and a restored row has to find its file; a replicate copies the
 * column, so a second row may hold the same key. Both are one question: does
 * any row, marked or not, still hold it?
 *
 * It reads the columns the row was loaded with. What the database deletes by
 * itself, through a cascade, is a row this never saw and cannot answer for.
 */
import { Logger } from "@nestjs/common";
import type { Component, DataAdapter, Row } from "@perchjs/core";
import { removeKeys, uploadsOf } from "./commit-uploads.js";
import type { PanelDisks } from "./storage.token.js";

const log = new Logger("PanelUploads");

export interface DeletedUploads {
  readonly data: DataAdapter;
  readonly model: string;
  /** Every form that writes this model, since each may declare its own fields. */
  readonly forms: readonly Component[];
  readonly disks: PanelDisks;
}

/**
 * Never raises. The rows are gone by now, and answering an error for a store
 * that is down would tell a reader the delete failed when it did not.
 */
export async function dropDeleted(
  { data, model, forms, disks }: DeletedUploads,
  rows: readonly Row[],
): Promise<void> {
  if (rows.length === 0) return;

  // By column and disk, so two forms declaring one field ask about it once.
  const columns = new Map<string, { column: string; disk: string }>();
  for (const upload of forms.flatMap(uploadsOf)) {
    const { disk } = upload.state;
    columns.set(JSON.stringify([upload.name, disk]), { column: upload.name, disk });
  }

  try {
    const entries: { disk: string; key: string }[] = [];
    for (const { column, disk } of columns.values()) {
      const keys = rows
        .map((row) => row[column])
        .filter((key): key is string => typeof key === "string" && key !== "");
      for (const key of await unheld(data, model, column, keys)) {
        entries.push({ disk, key });
      }
    }
    await removeKeys(entries, disks);
  } catch (error) {
    log.warn(
      `A deleted ${model} left files behind: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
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
