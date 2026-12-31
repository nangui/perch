/**
 * The rows a filter by a relation offers.
 *
 * Asked for when a reader opens the filters, and not sent with every page: a
 * list is turned far more often than it is narrowed.
 *
 * Which relation, which column names a row and whether it may be searched all
 * come from the table. A request brings the name of a filter and what was typed.
 */
import { NotFoundException } from "@nestjs/common";
import type { DataAdapter, Table } from "@perchjs/core";
import { declaredFilters, SelectFilter } from "@perchjs/core";
import { mayReach } from "./authorization.js";
import { mayList } from "./records.js";
import { MAX_TERM } from "./records-query.js";
import { reachManager } from "./relation-reach.js";
import type { FilterChoice } from "./relationship-options.js";
import { optionReader } from "./relationship-options.js";
import type { RegisteredResource } from "./resource-registry.js";

export interface FilterChoices {
  readonly options: readonly FilterChoice[];
}

/** How many are offered. A list longer than this is one to search. */
const MOST = 50;

interface Asking {
  readonly data: DataAdapter | null;
  readonly resource: RegisteredResource | undefined;
  readonly filter: string;
  readonly term: unknown;
  readonly user: unknown;
}

/** For the resource's own list, under what the list is refused by. */
export async function filterChoices(asking: Asking): Promise<FilterChoices> {
  const { data, resource, user } = asking;
  if (resource === undefined || data === null) throw new NotFoundException();
  const { can } = resource.instance;
  if (!(await mayReach(can, user)) || !mayList(can)) throw new NotFoundException();

  return await choices(
    data,
    resource.metadata.model,
    resource.instance.table?.(),
    asking,
  );
}

/** For a relation manager's list, under what that one is refused by. */
export async function childFilterChoices(
  asking: Asking & { readonly parentId: string; readonly relation: string },
): Promise<FilterChoices> {
  const { data, manager, scope } = await reachManager({ ...asking, needs: "view" });
  return await choices(data, scope.model, manager.state.table, asking);
}

async function choices(
  data: DataAdapter,
  model: string,
  table: Table | undefined,
  asking: Asking,
): Promise<FilterChoices> {
  const filter =
    table === undefined ? undefined : declaredFilters(table).get(asking.filter);
  if (!(filter instanceof SelectFilter) || filter.relation === undefined) {
    throw new NotFoundException();
  }

  const typed =
    typeof asking.term === "string" ? asking.term.trim().slice(0, MAX_TERM) : "";
  const rows = await optionReader(data, model).list(
    filter.relation,
    MOST,
    // An emptied box is the first of them again, and not a search for nothing.
    filter.isSearchable && typed !== "" ? typed : undefined,
  );
  return {
    options: rows.map(({ value, label }) => ({ value: String(value), label })),
  };
}
