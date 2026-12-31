/**
 * A list, taken away as a file.
 *
 * The same rows and columns the list shows, read by the same code, under the
 * refusals the list has and one more: the table has to declare the export, and
 * the export may have a guard of its own.
 */
import { NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import type { DataAdapter } from "@perchjs/core";
import { computedRows, ExportAction, writeCsv } from "@perchjs/core";
import { authorize, mayReach } from "./authorization.js";
import { mayList, readListing } from "./records.js";
import type { RawQuery } from "./records-query.js";
import type { RegisteredResource } from "./resource-registry.js";
import type { PanelDisks } from "./storage.token.js";

export interface ExportedFile {
  readonly name: string;
  readonly text: string;
}

export async function exportRecords(options: {
  readonly data: DataAdapter | null;
  readonly resource: RegisteredResource | undefined;
  /** Which export: a table may offer more than one. */
  readonly action: string;
  readonly raw: RawQuery;
  readonly user: unknown;
  readonly disks: PanelDisks;
}): Promise<ExportedFile> {
  const { data, resource, user } = options;
  if (resource === undefined || data === null) throw new NotFoundException();

  const { can } = resource.instance;
  if (!(await mayReach(can, user)) || !mayList(can)) throw new NotFoundException();

  const declared = resource.instance.table?.();
  const action = declared?.state.headerActions.find(
    (one): one is ExportAction =>
      one instanceof ExportAction && (one.state.name ?? one.type) === options.action,
  );
  if (declared === undefined || action === undefined || !(await action.allows(user))) {
    throw new NotFoundException();
  }

  const { model, slug } = resource.metadata;
  const { table = declared, ordered } = await readListing({
    data,
    model,
    table: declared,
    raw: options.raw,
    mayReadDeleted: (await authorize(can, "viewDeleted", user)) === "allowed",
    user,
  });

  // One read, so the file is one view of the table: pages are queries of their
  // own, and a row added between two of them is in the file twice or missing
  // from it. One row more than fits is how it learns that they do not.
  const { rows: most, delimiter } = action.state;
  const { rows } = await data.findMany({
    ...ordered,
    skip: 0,
    take: most + 1,
    count: false,
  });
  if (rows.length > most) {
    throw new UnprocessableEntityException(
      `This list has more than ${most.toLocaleString("en-US")} rows, which is as ` +
        "many as one file holds. Filter it and export again.",
    );
  }

  return {
    // A slug may be written in any alphabet, and a header may not.
    name: `${slug.replace(/[^\w-]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.csv`,
    text: writeCsv({
      ir: data.ir(),
      model,
      table,
      rows: computedRows(rows, table),
      delimiter,
      context: { fileUrl: (disk, key) => options.disks[disk]?.url(key) },
    }),
  };
}
