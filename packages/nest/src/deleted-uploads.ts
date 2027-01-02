/**
 * The files a deleted row was the only one pointing at.
 *
 * The key was in the row, so once the row is gone nothing can name the file
 * again: the sweep reads the staging prefix and nothing else. Whoever takes the
 * row away takes its attachments with it, or they stay in the store for good.
 *
 * It reads the columns the row was loaded with. What the database deletes by
 * itself, through a cascade, is a row this never saw and cannot answer for.
 */
import type { Component, Row } from "@perchjs/core";
import { uploadsOf } from "./commit-uploads.js";
import type { LetGo, UploadsOf } from "./unheld-uploads.js";
import { dropUnheld } from "./unheld-uploads.js";

export interface DeletedUploads extends UploadsOf {
  /** Every form that writes this model, since each may declare its own fields. */
  readonly forms: readonly Component[];
}

export async function dropDeleted(
  { forms, ...of }: DeletedUploads,
  rows: readonly Row[],
): Promise<void> {
  // By column and disk, so two forms declaring one field ask about it once.
  const columns = new Map<string, { column: string; disk: string }>();
  for (const upload of forms.flatMap(uploadsOf)) {
    const { disk } = upload.state;
    columns.set(JSON.stringify([upload.name, disk]), { column: upload.name, disk });
  }

  const gone: LetGo[] = [];
  for (const { column, disk } of columns.values()) {
    for (const row of rows) {
      const key = row[column];
      if (typeof key === "string" && key !== "") {
        gone.push({ disk, key, column, through: [] });
      }
    }
  }
  await dropUnheld(of, gone);
}
