/**
 * What a search across the panel reads, and what it says of what it found.
 *
 * It reaches nothing a list does not. The columns are the ones a table declared
 * `.searchable()`, narrowed to those this reader is shown; the resources are
 * the ones this reader may list; and the rows come through the adapter, so
 * whatever narrows a list there narrows this.
 */
import { Logger } from "@nestjs/common";
import type { Column, DataAdapter, Row, Table } from "@perchjs/core";
import {
  computedRows,
  presentRows,
  readPath,
  searchablePaths,
  shownColumns,
  TextColumn,
} from "@perchjs/core";
import { authorize, mayReach } from "./authorization.js";
import type { NavigationItem } from "./navigation.js";
import { mayList, resourcePath } from "./records.js";
import { defaultOf, planFor } from "./records-query.js";
import type { RegisteredResource } from "./resource-registry.js";

/** How many records one resource answers with. The rest are in its list. */
const PER_RESOURCE = 5;

/**
 * How many resources are asked at once.
 *
 * Half of what a `pg` pool holds unless told otherwise, and the pool is the
 * application's: a search must not be what the rest of it waits behind.
 */
const AT_A_TIME = 5;

export interface SearchAnswer {
  /** What was searched for, which is not always the whole of what was typed. */
  readonly term: string;
  /** The menu's entries whose name holds the term. */
  readonly pages: readonly SearchPage[];
  /** One for each resource with something to say, in the menu's order. */
  readonly groups: readonly SearchGroup[];
}

export interface SearchPage {
  readonly label: string;
  readonly href: string;
  readonly icon?: string;
}

export interface SearchGroup {
  readonly label: string;
  readonly icon?: string;
  readonly results: readonly SearchResult[];
  /** The resource's list, narrowed to the term, where it holds more than this. */
  readonly more?: string;
  /**
   * This one could not be searched.
   *
   * Said rather than left out: an absent group reads as a record that does not
   * exist, and somebody would go on to create it again.
   */
  readonly failed?: true;
}

export interface SearchResult {
  readonly title: string;
  readonly href: string;
  readonly details: readonly SearchDetail[];
}

/** Under the column's own heading, or its path where it declared none. */
export interface SearchDetail {
  readonly path: string;
  readonly label?: string;
  readonly value: string;
}

export interface PanelSearch {
  readonly term: string;
  readonly root: string;
  readonly user: unknown;
  readonly resources: readonly RegisteredResource[];
  /** This reader's own, already filtered: it is where the order comes from. */
  readonly menu: readonly NavigationItem[];
  readonly data: DataAdapter | null;
}

const log = new Logger("PanelSearch");

export async function searchPanel(search: PanelSearch): Promise<SearchAnswer> {
  const { term, menu, data } = search;
  const wanted = term.toLowerCase();

  const found =
    data === null
      ? []
      : await fewAtATime(inMenuOrder(search), ({ resource, list }) =>
          groupOf(search, data, resource, list),
        );

  return {
    term,
    pages: menu
      .filter((entry) => entry.label.toLowerCase().includes(wanted))
      .map(({ label, href, icon }) => ({
        label,
        href,
        ...(icon === undefined ? {} : { icon }),
      })),
    groups: found.filter((group) => group !== undefined),
  };
}

interface Listed {
  readonly resource: RegisteredResource;
  /** Where its list is. */
  readonly list: string;
}

function inMenuOrder({ resources, root, menu }: PanelSearch): readonly Listed[] {
  const place = new Map(menu.map((entry, at) => [entry.href, at] as const));
  return resources
    .flatMap((resource) => {
      const list = resourcePath(root, resource.metadata.slug);
      return list === undefined ? [] : [{ resource, list }];
    })
    .sort((a, b) => (place.get(a.list) ?? 0) - (place.get(b.list) ?? 0));
}

/** What one resource found, or nothing where it has nothing to say. */
async function groupOf(
  search: PanelSearch,
  data: DataAdapter,
  resource: RegisteredResource,
  list: string,
): Promise<SearchGroup | undefined> {
  const { instance, metadata } = resource;
  if (instance.globalSearch === false) return undefined;

  // The two questions its list asks, before anything is read. A resource that
  // decides row by row has no list, and its rows are not to be had here either.
  if (!mayList(instance.can)) return undefined;
  if (!(await mayReach(instance.can, search.user))) return undefined;

  const heading = {
    label: metadata.pluralLabel,
    ...(metadata.icon === undefined ? {} : { icon: metadata.icon }),
  };
  try {
    const declared = instance.table?.();
    if (declared === undefined) return undefined;
    const table = await shownColumns(declared, search.user);
    const paths = [...searchablePaths(table)];
    if (paths.length === 0) return undefined;

    const model = metadata.model;
    const said = saying(resource, data, declared, table, paths);
    const sort = defaultOf(declared);
    const include = planFor(model, data.ir(), said.table);
    const { rows } = await data.findMany({
      model,
      search: { term: search.term, paths },
      // One more than is shown, which is how it knows there are more without
      // asking how many.
      take: PER_RESOURCE + 1,
      count: false,
      ...(sort === undefined ? {} : { sort: [sort] }),
      ...(include === undefined ? {} : { include }),
    });
    if (rows.length === 0) return undefined;

    const narrowed = `${list}?search=${encodeURIComponent(search.term)}`;
    const kept = rows.slice(0, PER_RESOURCE);
    // Drawn from what the columns let out, and authorised on the row itself.
    const drawn = presentRows(computedRows(kept, said.table), said.table);
    const results: SearchResult[] = [];
    for (const [at, row] of kept.entries()) {
      const key = row[data.meta(model).primaryKey.name] as string | number;
      results.push({
        ...describe(drawn[at] ?? row, key, metadata.label, said),
        href: await addressOf(resource, search.user, row, key, list, narrowed),
      });
    }

    return {
      ...heading,
      results,
      ...(rows.length > PER_RESOURCE ? { more: narrowed } : {}),
    };
  } catch (error) {
    // The others still answer. The reader is told that this one did not, and
    // why is in the log and nowhere else.
    log.error(
      `"${metadata.slug}" could not be searched`,
      error instanceof Error ? error.stack : String(error),
    );
    return { ...heading, results: [], failed: true };
  }
}

interface Saying {
  readonly title?: string;
  readonly details: readonly Column[];
  /** Every column a result reads, for what loads them and what lets them out. */
  readonly table: Table;
}

/**
 * Which paths a result is made of, for this reader.
 *
 * A path that belongs to a column they are not shown is dropped, whoever named
 * it: a value kept out of the list would otherwise be one search away. The
 * label field goes by the table as well, so a field the author never put in it
 * is not said here for the first time.
 */
function saying(
  resource: RegisteredResource,
  data: DataAdapter,
  declared: Table,
  shown: Table,
  searched: readonly string[],
): Saying {
  const own = resource.instance.globalSearch;
  const said = typeof own === "object" ? own : {};

  const byPath = new Map(
    shown.state.columns.map((column) => [column.state.path, column] as const),
  );
  const read = new Set(shown.state.columns.flatMap((column) => column.paths));
  const hidden = new Set(
    declared.state.columns
      .flatMap((column) => [column.state.path, ...column.paths])
      .filter((path) => !byPath.has(path) && !read.has(path)),
  );

  const label = data.meta(resource.metadata.model).labelField;
  const wanted = said.title ?? (byPath.has(label) ? label : undefined);
  const title = wanted === undefined || hidden.has(wanted) ? undefined : wanted;

  const extra: Column[] = [];
  const columnAt = (path: string): Column => {
    const held = byPath.get(path);
    if (held !== undefined) return held;
    const made = TextColumn.make(path);
    byPath.set(path, made);
    extra.push(made);
    return made;
  };

  if (title !== undefined) columnAt(title);
  const details = [...new Set(said.details ?? searched)]
    .filter((path) => path !== title && !hidden.has(path))
    .map(columnAt);

  return {
    ...(title === undefined ? {} : { title }),
    details,
    table:
      extra.length === 0 ? shown : shown.columns([...shown.state.columns, ...extra]),
  };
}

function describe(
  row: Row,
  key: string | number,
  label: string,
  said: Saying,
): Omit<SearchResult, "href"> {
  const title = said.title === undefined ? undefined : words(row, said.title);
  return {
    // A key alone says nothing about what it is the key of.
    title: title ?? `${label} ${String(key)}`,
    details: said.details.flatMap((column) => {
      const { path, label: heading } = column.state;
      const value = words(row, path);
      if (value === undefined) return [];
      return [{ path, ...(heading === undefined ? {} : { label: heading }), value }];
    }),
  };
}

/** A value as a line of text, or nothing where it is not one. */
function words(row: Row, path: string): string | undefined {
  const held = readPath(row, path);
  // A decimal is an object that knows how to write itself down.
  const value =
    typeof held === "object" && held !== null && "toJSON" in held
      ? (held as { toJSON: () => unknown }).toJSON()
      : held;
  if (typeof value === "string") return value.trim() === "" ? undefined : value;
  return typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
    ? String(value)
    : undefined;
}

/**
 * An address this reader can open, or the list it is in.
 *
 * Asked of the row, which is in hand, and for the reason the page itself will
 * ask: a result leading to a page that is not there is a promise the panel
 * broke. The View page has no policy left to ask about here, a resource with
 * one having been left out already.
 */
async function addressOf(
  { instance }: RegisteredResource,
  user: unknown,
  row: Row,
  key: string | number,
  list: string,
  narrowed: string,
): Promise<string> {
  const record = `${list}/${encodeURIComponent(String(key))}`;
  if (instance.infolist !== undefined) return record;

  // Only where there is a rule about rows. `viewAny` was asked once already,
  // and asking it again for each of five rows would be five queries where the
  // policy makes one.
  const mayEdit =
    instance.can?.update === undefined ||
    (await authorize(instance.can, "edit", user, row)) === "allowed";
  return mayEdit ? `${record}/edit` : narrowed;
}

/** In order, a few in the air: the answers come back where the questions were. */
async function fewAtATime<T, R>(
  items: readonly T[],
  ask: (item: T) => Promise<R>,
): Promise<readonly R[]> {
  const answers: R[] = [];
  let next = 0;
  const take = async (): Promise<void> => {
    while (next < items.length) {
      const at = next;
      next += 1;
      answers[at] = await ask(items[at] as T);
    }
  };
  await Promise.all(Array.from({ length: AT_A_TIME }, take));
  return answers;
}
