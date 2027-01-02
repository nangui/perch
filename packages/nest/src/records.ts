/**
 * Listing a resource, once, for the two places that do it.
 *
 * The API route answers a fetch and the list page embeds the first page in its
 * shell. Both have to apply the same rules — who may list, which sorts are
 * accepted, which columns leave the server — and a security boundary written
 * twice is a boundary that will diverge.
 */
import { NotFoundException } from "@nestjs/common";
import type {
  Clause,
  ColumnTree,
  GroupCount,
  GroupKey,
  Summary,
  Component,
  Option,
  DataAdapter,
  Id,
  Narrowing,
  Query,
  Row,
  Sort,
  Table,
  JoinNarrowing,
} from "@perchjs/core";
import {
  Field,
  findModel,
  isResolver,
  groupReads,
  narrowingOf,
  normaliseOptions,
  computedRows,
  summariesFrom,
  summaryAggregations,
  presentRows,
  SelectFilter,
  serialiseTable,
  shownColumns,
  SOFT_DELETE_FIELD,
  WritableColumn,
} from "@perchjs/core";
import type { Authorization, Verdict } from "./authorization.js";
import { authorize, mayReach } from "./authorization.js";
import type { Asked } from "./offered-actions.js";
import {
  askedEarly,
  lockedRows,
  offeredActions,
  saidFinal,
  onlyUpdate,
} from "./offered-actions.js";
import { sameOrigin } from "./panel-root.js";
import type { RawQuery } from "./records-query.js";
import type { FilterChoice } from "./relationship-options.js";
import { keyReader, optionReader, withOptions } from "./relationship-options.js";
import type { AcceptedFilter } from "./records-query.js";
import { DEFAULT_PER_PAGE, readList } from "./records-query.js";
import type { RegisteredResource } from "./resource-registry.js";
import type { PanelDisks } from "./storage.token.js";
import { project, visibleKeys } from "./row-projection.js";

export interface RecordsResponse {
  readonly rows: readonly Row[];
  readonly total: number;
  /**
   * The page actually served and its size, which are not always the ones that
   * were asked for: `perPage` is capped and paging is stopped at a depth past
   * which nobody is reading. Read from the query the server built rather than
   * echoed back, for the reason `sort` is — a client that draws its controls
   * from what it requested draws a state the server refused.
   */
  readonly page: number;
  readonly perPage: number;
  /** Empty for a resource that declares no table. */
  readonly columns: ColumnTree;
  /**
   * Which of the rows above are marked deleted, by key.
   *
   * Beside the rows rather than inside them: a row is rebuilt from the columns
   * a table declared, and a marker put in one would be a column nobody
   * declared. One bit is all the client needs — a restore belongs on a marked
   * row and a delete on a live one, and offering either where it does nothing
   * is a button a reader presses to no effect.
   *
   * Absent on a model with nothing to mark.
   */
  readonly deleted?: readonly Id[];
  /**
   * Which of the rows above this reader may not change, by key.
   *
   * Only where the answer turns on the row. Whoever may change none of them is
   * not sent the button in the first place.
   */
  readonly locked?: readonly Id[];
  /**
   * The order actually applied, which is not always the one that was asked for
   * — an undeclared column is dropped in silence. The client draws its sort
   * indicator from this rather than from what it requested, or it shows a state
   * the server never agreed to.
   */
  readonly sort?: Sort;
  /**
   * The term actually searched for, which is not always the one that was asked
   * for — it is capped, and a resource whose columns declare no search drops it
   * entirely. The box on the client is filled from this for the reason the sort
   * indicator is: showing what was typed after the server refused it is the
   * client inventing a state.
   */
  readonly search?: string;
  /**
   * The filters actually applied, by name. Drawn from rather than echoed: a
   * name nothing declared never appears here, so a control cannot show a value
   * the server ignored.
   */
  readonly filters?: Readonly<Record<string, string>>;
  /**
   * What the footer says, by column path, for the columns that asked.
   *
   * Beside the rows rather than in them, like `deleted`: a summary is about
   * all of them and a row has no place to carry it. Worked out over the whole
   * narrowed set and not over the page, so the number does not move when
   * somebody turns one.
   *
   * Absent where no column asked, and a column this reader does not get is
   * absent too: it is dropped before the question is asked, so a total of a
   * column somebody may not see is a total that was never worked out.
   */
  readonly summaries?: Readonly<Record<string, readonly Summary[]>>;
  /**
   * How many rows sit under each value of the grouped column.
   *
   * Which column that is comes with the table's shape, as `columns.groupBy`,
   * being a fact about the table rather than about this page. These are the
   * sizes, and each is the whole group's rather than the part of it on the
   * page: a number that grew as somebody paged through one group would not be
   * a size.
   *
   * Only the groups this page's rows fall into. A header is drawn where the
   * rows cross a boundary, so those are the only ones it can draw, and asking
   * about the rest would be a read that grows with the table.
   *
   * Absent where the table gathers nothing, and where a page held no rows.
   */
  readonly groups?: readonly GroupCount[];
  /**
   * What the model calls its primary key, and where its pages live. Together
   * they are how a row action addresses one row: `${resourcePath}/${row[recordKey]}`.
   * Sent rather than assumed — a model keyed on `uuid` had the client falling
   * back to a positional index.
   *
   * `resourcePath` is absent when the root it was built from is not one this
   * origin owns, and then an action offers nothing rather than a link off the
   * site.
   */
  readonly recordKey: string;
  readonly resourcePath?: string;
}

/**
 * A resource that decides visibility row by row cannot be listed yet.
 *
 * `can.view` is asked about one record, and a list has none in hand. Answering
 * it after the fact would be worse than not asking: the page would come back
 * short, the total would lie, and rows the caller may not open would already
 * have crossed the wire. The scoping that answers this properly belongs to the
 * adapter and does not exist.
 *
 * So it fails closed, and gains its list when scoping arrives.
 */
export function mayList(can: Authorization | undefined): boolean {
  return can?.view === undefined;
}

/**
 * Throws `NotFoundException` for absent, forbidden and unlistable alike:
 * enumerating resources has to tell a caller nothing.
 */
export async function listRecords(
  data: DataAdapter | null,
  resource: RegisteredResource | undefined,
  raw: RawQuery,
  user: unknown,
  root: string,
  disks: PanelDisks = {},
): Promise<RecordsResponse> {
  if (resource === undefined || data === null) throw new NotFoundException();

  const can = resource.instance.can;
  if (!(await mayReach(can, user)) || !mayList(can)) throw new NotFoundException();

  return await listOf({
    disks,
    data,
    model: resource.metadata.model,
    table: resource.instance.table?.(),
    raw,
    mayReadDeleted: (await authorize(can, "viewDeleted", user)) === "allowed",
    // Asked of the principal, because there is no row in hand yet. A policy
    // that wants one answers `needs-record`, and the cell is offered: the write
    // itself asks again with the row, which is where the answer is real.
    mayWrite: (await authorize(can, "edit", user)) !== "denied",
    asked: (permission) => askedEarly(can, permission, user),
    mayChange: (row) => askedEarly(onlyUpdate(can), "edit", user, row),
    form: resource.instance.form(),
    user,
    ...pathOrNothing(resourcePath(root, resource.metadata.slug)),
  });
}

/** What a list is read from, whoever asked for it. */
export interface ListOptions {
  readonly data: DataAdapter;
  /**
   * What a column of uploads resolves its keys through. A key is not an
   * address, and which disk answers is the host's arrangement.
   */
  readonly disks?: PanelDisks;
  readonly model: string;
  readonly table: Table | undefined;
  readonly raw: RawQuery;
  /**
   * Narrowed by the server, never by the request. Added after the declared
   * filters rather than among them, so nothing a client sends can widen it.
   */
  readonly scope?: Clause;
  /**
   * The same narrowing where no column carries it — a many-to-many, whose join
   * table belongs to neither model. Exactly one of these two is ever set, and
   * which is decided from the derived scope rather than here.
   */
  readonly joinedTo?: JoinNarrowing;
  readonly resourcePath?: string;
  /**
   * Whether this reader may lift the read's own exclusion. Default `true`: a
   * caller with no policy to ask is a caller with nothing to refuse.
   */
  readonly mayReadDeleted?: boolean;
  /**
   * Whether this reader may write a cell at all. Default `false`: a caller that
   * has not thought about it offers no control, which is the safe way round.
   */
  readonly mayWrite?: boolean;
  /** What each button is held to. Absent where there is no policy to ask. */
  readonly asked?: Asked;
  /** Whether this reader may change one row, where that turns on which. */
  readonly mayChange?: (row: Row) => Promise<Verdict>;
  /** The form that owns the fields a writable column writes through. */
  readonly form?: Component;
  /**
   * Who is reading, for the filters that carry a form of their own.
   *
   * A tree resolved without them decides visibility for nobody: a field a
   * policy hides would be offered, and the value behind it admitted.
   */
  readonly user?: unknown;
}

/** A request, read against what the table declared and who is asking. */
export interface ListReading {
  /** Narrowed to the columns this reader is given. */
  readonly table: Table | undefined;
  /** What was accepted, in the reader's own order. */
  readonly query: Query;
  /** The same, gathered first where the table gathers. What is sent. */
  readonly ordered: Query;
  readonly filters: Readonly<Record<string, string>>;
  readonly forms: ReadonlyMap<string, AcceptedFilter>;
}

/**
 * Which rows a request is about, and in what order.
 *
 * Its own function because two routes ask: the list, a page at a time, and the
 * export, all at once. Two readings of one filter would end with a file that
 * does not match the screen it was taken from.
 */
export async function readListing(options: ListOptions): Promise<ListReading> {
  const { data, model, raw, scope } = options;
  // Narrowed for this reader before anything reads the columns: what is
  // projected out of a row, what is presented and what is sent all follow from
  // them, so a column refused here is one whose values never leave the server.
  const table =
    options.table === undefined
      ? undefined
      : await shownColumns(options.table, options.user);
  const read = await readList(
    model,
    data.ir(),
    raw,
    table,
    options.mayReadDeleted ?? true,
    {
      user: options.user,
      ...withOptions(data, model),
      readKey: keyReader(data, model),
    },
  );
  const narrowed: Query =
    scope === undefined
      ? read.query
      : { ...read.query, clauses: [...(read.query.clauses ?? []), scope] };
  const query: Query =
    options.joinedTo === undefined
      ? narrowed
      : { ...narrowed, joinedTo: options.joinedTo };
  // Gathered ahead of the reader's own order. A group whose rows are scattered
  // down a page is not a group, and a header appearing three times has stopped
  // meaning anything; what the reader asked for orders within the group.
  //
  // Only the read is ordered this way. What comes back as `sort` is still the
  // reader's, or a client would draw its indicator on a column nobody chose.
  const gathering = table?.state.groupBy;
  const ordered: Query =
    gathering === undefined
      ? query
      : {
          ...query,
          sort: [{ path: gathering, direction: "asc" }, ...(query.sort ?? [])],
        };
  return { table, query, ordered, filters: read.filters, forms: read.forms };
}

/**
 * The reading half, with no resource in it.
 *
 * Shared because a relation manager lists rows the same way a resource does —
 * the same sorting, filtering, searching and loading plan — and differs in one
 * thing: which rows it may see at all. Two readers would drift, and the one
 * that drifted would be the one with the narrowing in it.
 */
export async function listOf(options: ListOptions): Promise<RecordsResponse> {
  const { data, model } = options;
  const mayReadDeleted = options.mayReadDeleted ?? true;
  const ir = data.ir();
  const { table, query, ordered, filters, forms } = await readListing(options);
  // Asked beside the page rather than after it: two reads over one set of
  // rows, and a footer that waited for the page would add its own latency to
  // every list that has one.
  //
  // Narrowed through `narrowingOf`, so the paging half cannot reach it. A
  // total of the twenty-five rows on screen is a number that moves when
  // somebody turns a page, which is not what a total means.
  // Whether there is a footer is the same question as whether anything was
  // asked for, so it is read off the aggregations rather than worked out by
  // walking the columns a second time on every list.
  const asked = table === undefined ? {} : summaryAggregations(table);
  const gathering = table?.state.groupBy;
  const [found, worked, names] = await Promise.all([
    data.findMany(ordered),
    Object.keys(asked).length === 0
      ? undefined
      : data.aggregate({ ...narrowingOf(query), aggregations: asked }),
    chosenNames(data, model, table, filters),
  ]);
  const summaries =
    table === undefined || worked === undefined
      ? undefined
      : summariesFrom(table, worked);

  // After the page rather than beside it, because what bounds this is the page:
  // the keys its own rows hold. That is the cost of the bound, and it is the
  // right way round, an unbounded grouped read being one that grows with the
  // table.
  const groups =
    gathering === undefined
      ? undefined
      : await gathered(data, narrowingOf(ordered), gathering, found.rows);
  const applied = query.sort?.[0];
  const perPage = query.take ?? DEFAULT_PER_PAGE;

  const key = data.meta(model).primaryKey.name;
  const marks = findModel(ir, model)?.hasSoftDelete === true;
  const marked = marks
    ? found.rows
        .filter((row) => row[SOFT_DELETE_FIELD] != null)
        .map((row) => row[key] as Id)
    : [];

  const columns =
    table === undefined
      ? { columns: [], filters: [], actions: [], headerActions: [], bulkActions: [] }
      : offered(
          saidFinal(serialiseTable(table), marks),
          table,
          options.form,
          mayReadDeleted,
          options.mayWrite === true,
          forms,
          names,
        );
  const drawn =
    table === undefined || options.asked === undefined
      ? columns
      : await offeredActions(columns, table, options.asked);
  const locked =
    options.mayChange === undefined
      ? []
      : await lockedRows(drawn.actions, found.rows, key, options.mayChange);

  return {
    // Computed before projected: a resolver reads the row the database gave,
    // and what is kept afterwards is what it returned.
    rows: presentRows(
      project(computedRows(found.rows, table), visibleKeys(model, ir, table)),
      table,
      {
        fileUrl: (disk, key) => (options.disks ?? {})[disk]?.url(key),
      },
    ),
    total: found.total,
    page: Math.floor((query.skip ?? 0) / perPage) + 1,
    perPage,
    columns: drawn,
    recordKey: key,
    ...(summaries === undefined ? {} : { summaries }),
    ...(groups === undefined || groups.length === 0 ? {} : { groups }),
    ...(marked.length === 0 ? {} : { deleted: marked }),
    ...(locked.length === 0 ? {} : { locked }),
    ...(options.resourcePath === undefined
      ? {}
      : { resourcePath: options.resourcePath }),
    ...(applied === undefined ? {} : { sort: applied }),
    ...(query.search === undefined ? {} : { search: query.search.term }),
    ...(Object.keys(filters).length === 0 ? {} : { filters }),
  };
}

/**
 * The table as this reader gets it.
 *
 * A control the server would ignore is a control that is not drawn. The same
 * reading `filters` already gets: what comes back names what was applied, so a
 * box a reader can move and nothing answers has no business being there.
 */
/**
 * The table as this reader gets it.
 *
 * Which columns offer a control is not a fact about the table — a column is
 * writable or it is not, and that is the same for everybody. It is a fact about
 * the one asking, so it is added here rather than serialised, and it is read
 * off the declared column beside its node rather than from a list of type names
 * this file would have to be told to update.
 */
function offered(
  columns: ColumnTree,
  table: Table,
  form: Component | undefined,
  mayReadDeleted: boolean,
  mayWrite: boolean,
  /** The resolved trees of the filters that carry a form of their own. */
  forms: ReadonlyMap<string, AcceptedFilter>,
  /** The row each filter by a relation is set to, by the filter's name. */
  names: ReadonlyMap<string, FilterChoice>,
): ColumnTree {
  const declared = table.state.columns;
  const fields = new Map(
    (form === undefined ? [] : everything(form))
      .filter((component): component is Field => component instanceof Field)
      .map((field) => [field.name, field] as const),
  );

  return {
    ...columns,
    columns: columns.columns.map((column, at) =>
      mayWrite && declared[at] instanceof WritableColumn
        ? { ...column, editable: true as const, ...hints(fields.get(column.path)) }
        : column,
    ),
    filters: (mayReadDeleted
      ? columns.filters
      : columns.filters.filter((one) => one.type !== "TrashedFilter")
    ).map((one) => {
      const named = names.get(one.name);
      if (named !== undefined) return { ...one, options: [named] };
      // A filter with a form of its own is drawn from the tree the server
      // resolved, options and all — the declaration alone would draw a `Select`
      // with nothing in it.
      const own = forms.get(one.name);
      return own?.tree === undefined
        ? one
        : {
            ...one,
            schema: own.tree,
            state: own.state ?? {},
            ...(own.clauses === undefined ? {} : { narrows: true as const }),
          };
    }),
  };
}

/**
 * What the rows chosen in the filters are called.
 *
 * Read by their key and beside the page: the clause is made without them, so
 * the list waits for no name. A row that is gone has none, and the client is
 * left with the key it sent.
 */
async function chosenNames(
  data: DataAdapter,
  model: string,
  table: Table | undefined,
  filters: Readonly<Record<string, string>>,
): Promise<ReadonlyMap<string, FilterChoice>> {
  const read = optionReader(data, model);
  const found = await Promise.all(
    (table?.state.filters ?? []).map(async (filter) => {
      const key = filters[filter.state.name];
      if (!(filter instanceof SelectFilter) || key === undefined) return [];
      if (filter.relation === undefined) return [];
      const row = await read.one(filter.relation, key);
      return row === undefined
        ? []
        : [[filter.state.name, { value: key, label: row.label }] as const];
    }),
  );
  return new Map(found.flat());
}

/** Every component in a tree, so a path can be looked up wherever it sits. */
function everything(component: Component): readonly Component[] {
  return [component, ...component.children.flatMap(everything)];
}

/**
 * What a field says about itself that a cell needs to draw a control.
 *
 * The form owns the rules, so the cell is told rather than asked to guess: the
 * kind of box, and how much it takes. Without this a cell draws a bare line of
 * text over an address and only says no after the round trip.
 */
function hints(field: Field | undefined): {
  flavour?: string;
  maxLength?: number;
  options?: readonly Option[];
} {
  if (field === undefined) return {};
  const state = field.state as { flavour?: unknown; maxLength?: unknown };
  const declared = field.declaredOptions;
  return {
    ...(typeof state.flavour === "string" ? { flavour: state.flavour } : {}),
    ...(typeof state.maxLength === "number" ? { maxLength: state.maxLength } : {}),
    // Only a list that is written down. One that comes from a resolver is a
    // different list per row, and the boot has already refused a column over
    // one — this is the same rule, on the other side of the wire.
    ...(declared === undefined || isResolver(declared)
      ? {}
      : { options: normaliseOptions(declared) }),
  };
}

/**
 * The path the resource's pages live under, or nothing.
 *
 * The root comes from the request, so it is attacker-shaped: a URL beginning
 * `//evil.com` makes `rootOf` return `//evil.com/admin`, and a link built from
 * that is protocol-relative — it leaves the site. `sameOrigin` is the guard the
 * redirect after a create already uses, and this is the same hole one route to
 * the left.
 */
/**
 * The groups this page's rows fall into, with each group's whole size.
 *
 * One read, or two where a page holds rows with nothing in that column, or
 * none at all: which it is comes from the schema and from the keys, and the
 * reasoning is in `groupReads` rather than here.
 *
 * The keys are read off the rows this page already has, so nothing is capped
 * and nothing needs to be: a page cannot hold more groups than it holds rows.
 */
async function gathered(
  data: DataAdapter,
  narrowing: Narrowing,
  by: string,
  rows: readonly Row[],
): Promise<readonly GroupCount[]> {
  const seen = new Map<string, GroupKey>();
  for (const row of rows) {
    const held = row[by];
    const key = (held === undefined ? null : held) as GroupKey;
    // Keyed by type as well as by value, so a row holding the word "null" and
    // a row holding nothing are two keys rather than one.
    seen.set(`${typeof key}:${String(key)}`, key);
  }

  const reads = groupReads(data.meta(narrowing.model), by, [...seen.values()]);
  const answered = await Promise.all(
    reads.map(async (clauses) =>
      data.groupBy({
        ...narrowing,
        by,
        clauses: [...(narrowing.clauses ?? []), ...clauses],
      }),
    ),
  );
  return answered.flat();
}

export function resourcePath(root: string, slug: string): string | undefined {
  return sameOrigin(`${root}/${slug}`);
}

function pathOrNothing(path: string | undefined): { resourcePath?: string } {
  return path === undefined ? {} : { resourcePath: path };
}
