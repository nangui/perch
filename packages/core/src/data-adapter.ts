/**
 * The outbound port. `@perchjs/prisma` implements it; the domain only ever sees
 * this shape.
 *
 * Nothing here mentions Prisma. That is the whole point: it is what makes a
 * Drizzle or a Mongoose adapter possible later without touching the engine, and
 * what lets the domain be tested without a database.
 */
import type { ModelMeta, Ir } from "./ir.js";

/** An opaque row. The engine addresses it through paths, never by shape. */
export type Row = Readonly<Record<string, unknown>>;

/** A primary key value. Strings and numbers cover v0.1; BigInt is serialised. */
export type Id = string | number;

export type SortDirection = "asc" | "desc";

export interface Sort {
  readonly path: string;
  readonly direction: SortDirection;
}

/** How a clause compares. */
export type ClauseOperator =
  | "equals"
  | "not"
  | "in"
  | "notIn"
  | "lt"
  | "lte"
  | "gt"
  | "gte"
  | "contains"
  | "startsWith"
  | "endsWith";

/**
 * One condition a query applies: a path, how to compare it, and to what.
 *
 * Not what a resource declares. A declaration carries a label and a control,
 * and produces one of these once a value arrives — which is the whole security
 * story: the path and the operator are settled by the declaration, and only the
 * value ever comes from outside.
 */
export interface Clause {
  readonly path: string;
  readonly operator: ClauseOperator;
  readonly value: unknown;
}

/**
 * A tree of relations to load eagerly. This is what makes the anti-N+1 rule
 * enforceable: a relation column contributes a branch here rather than a query
 * per row.
 */
export interface IncludePlan {
  readonly [relation: string]: true | IncludePlan;
}

export interface Search {
  readonly term: string;
  /** Dotted, like a sort's: `title`, or `author.name`. */
  readonly paths: readonly string[];
}

/**
 * Which rows a read is about.
 *
 * Declared once and extended rather than restated, because a page and a
 * summary of that page are two questions over one set of rows. Two
 * declarations of the set would let a footer total rows the table above it
 * never listed, and they would disagree by however far the copies had
 * drifted apart.
 */
export interface Narrowing {
  readonly model: string;
  readonly clauses?: readonly Clause[];
  /** Which rows to read. `without` where nothing says otherwise. */
  readonly deleted?: DeletedRows;
  /**
   * A term, and the paths it may reach.
   *
   * The paths are named rather than left to the adapter. Which columns a search
   * touches is an authorization decision — a match on a column nobody displays
   * answers a question about it, one letter at a time — so it is settled where
   * the declaration is read, not where the query is built.
   */
  readonly search?: Search;
  /**
   * Narrowed to the rows joined to one other row, where no column says which.
   *
   * A many-to-many is a to-many on both sides and a foreign key on neither —
   * the join table is the database's, and there is nothing on either model to
   * compare. So the narrowing names the relation instead of a column.
   *
   * Never built from a request. It is what scopes a relation manager to its
   * parent, which makes it the one narrowing a client must not be able to
   * write: a body naming another parent is a body reading somebody else's
   * rows, and no validation of the child could tell.
   */
  readonly joinedTo?: JoinNarrowing;
}

export interface Query extends Narrowing {
  readonly sort?: readonly Sort[];
  readonly skip?: number;
  readonly take?: number;
  readonly include?: IncludePlan;
  /**
   * `false` from a caller that will not read `total`.
   *
   * A page stops at its last row and a count visits every match, so on a term
   * half the table holds the count is nearly the whole cost of the read. A
   * list needs it, to say how many pages there are; a search across every
   * resource does not, and asks on almost every keystroke.
   *
   * An adapter that ignores this is slower and not wrong.
   */
  readonly count?: boolean;
}

export interface JoinNarrowing {
  /** The relation on the model being read that points back at the other row. */
  readonly relation: string;
  /** The column on that other row being compared — not always its key. */
  readonly key: string;
  readonly value: string | number;
  /**
   * Which side of the join to keep: the rows joined to it, or the rows not.
   *
   * `joined` lists what a manager holds. `apart` lists what could be added to
   * it — the same question asked the other way round, and asked here rather
   * than by reading everything and subtracting in memory, which is a page of
   * rows fetched to throw most of them away.
   */
  readonly holding?: "joined" | "apart";
}

/** What an aggregation asks the database to work out. */
export type AggregateFunction = "count" | "sum" | "avg" | "min" | "max";

/**
 * One value a caller wants worked out, and over which column.
 *
 * The function and the path belong to the declaration. Only the narrowing's
 * values ever come from outside, which is `Clause`'s rule for `Clause`'s
 * reason: a request able to name the column would report a salary one filter
 * at a time, and no check on a value could tell that it was happening.
 */
export interface Aggregation {
  readonly fn: AggregateFunction;
  /**
   * Absent counts rows. Present on a `count` counts the rows the column is not
   * null on, which is a different question and worth being able to ask.
   */
  readonly path?: string;
}

/**
 * What one aggregation answers.
 *
 * `null` where there was no row to work over, which is not a zero: a footer
 * printing 0 for a filter nothing matched states a total nobody worked out.
 * `count` is the one function that never answers null, and the contract holds
 * that rather than the type — a result whose shape followed its own `fn` is a
 * mapped type every caller would carry, for a null none of them has to handle.
 *
 * A string where a number would lie. A `Decimal` adds up exactly and a double
 * does not, and a `BigInt` total past `Number.MAX_SAFE_INTEGER` raises instead
 * of rounding. Both are columns a panel adds up, being money and being keys,
 * so the answer is widened rather than quietly rounded.
 */
export type AggregateValue = number | string | Date | null;

export interface AggregateQuery extends Narrowing {
  /**
   * Keyed by whatever the caller is drawing, because the port has no idea what
   * that is.
   *
   * One call carries all of them. A footer wanting a count, a total, an
   * average and a range asks once, so four answers that disagree with each
   * other are impossible rather than unlikely. Nothing bounds how many it may
   * carry: they come from a resource's own columns, never from a request.
   */
  readonly aggregations: Readonly<Record<string, Aggregation>>;
}

export type AggregateResult = Readonly<Record<string, AggregateValue>>;

/**
 * What a group is gathered under.
 *
 * Its own type rather than an aggregate's, because an aggregate never answers
 * a boolean and a grouping by one answers two groups. `null` is among them on
 * purpose: rows holding nothing in that column are a group, not rows left out
 * of the table.
 *
 * A `Decimal` and a `BigInt` arrive as strings, for the reason an aggregate's
 * do: neither survives a double, and a key that lost its last digits would
 * gather two groups into one.
 *
 * No date among them, because a timestamp is refused as a key: without a
 * bucket it is one group per row. A bucket would put one back here along with
 * the code that produced it.
 */
export type GroupKey = string | number | boolean | null;

export interface GroupQuery extends Narrowing {
  /**
   * The one column the rows are gathered by.
   *
   * One, not several. Groups within groups give a reader a tree to operate
   * where they asked for a list to read, and nothing in this project asks for
   * them.
   */
  readonly by: string;
}

/** One group: what gathers it, and how many rows are in the whole of it. */
export interface GroupCount {
  readonly key: GroupKey;
  /**
   * Every row of the group the narrowing kept, not the part of it on a page.
   *
   * A number that grew as somebody paged through one group would not be a
   * size, which is why this cannot be counted from the rows in hand.
   */
  readonly total: number;
}

/**
 * A query's narrowing, without how much of it to read.
 *
 * Here rather than at the call site, because this is where the split was
 * declared. A `take` reaching an aggregate would be an aggregate over a page,
 * and a total that changes when somebody turns a page is not a total; a
 * narrowing field left behind would be a total over rows the page never
 * listed. Both are lies a reader has no way to catch, so neither is left to a
 * caller to get right.
 *
 * Written out field by field rather than by copying what is not paging: this
 * way nothing travels that was not named, and what has to stay named is held
 * by a test, the type having no way to hold it.
 */
export function narrowingOf(query: Narrowing): Narrowing {
  return {
    model: query.model,
    ...(query.clauses === undefined ? {} : { clauses: query.clauses }),
    ...(query.deleted === undefined ? {} : { deleted: query.deleted }),
    ...(query.search === undefined ? {} : { search: query.search }),
    ...(query.joinedTo === undefined ? {} : { joinedTo: query.joinedTo }),
  };
}

/**
 * Which rows a read is asking for.
 *
 * `without` is the default everywhere, and it is named rather than assumed:
 * "show me the deleted ones" is a question a reader asks, and a default that
 * changed with the caller would be one nobody could predict.
 *
 * It reaches the relations too. A page that filters its own rows and loads a
 * relation that does not has filtered nothing that matters — the deleted
 * children arrive inside the parents.
 */
export type DeletedRows = "without" | "with" | "only";

export interface ReadOptions {
  readonly include?: IncludePlan;
  readonly deleted?: DeletedRows;
}

export interface Page {
  readonly rows: readonly Row[];
  /**
   * How many rows the query matches, however few of them are here.
   *
   * Not to be read where `count` was `false`: it is then only how many came
   * back.
   */
  readonly total: number;
}

/**
 * A write, including nested ones. Modelled as data rather than as Prisma's
 * argument shape so the domain can build it without knowing the adapter — and so
 * a Repeater in a single transaction (milestone A3) is expressible.
 */
export interface WriteTree {
  readonly set?: Readonly<Record<string, unknown>>;
  readonly relations?: Readonly<Record<string, RelationWrite>>;
}

export interface RelationWrite {
  readonly create?: readonly WriteTree[];
  readonly connect?: readonly Id[];
  readonly disconnect?: readonly Id[];
  readonly update?: readonly { readonly id: Id; readonly data: WriteTree }[];
  readonly delete?: readonly Id[];
}

/**
 * A row that could not be destroyed, because others point at it.
 *
 * Thrown by an adapter in place of whatever its database said, which is the one
 * part of a failed delete a reader can do something about. Anything else that
 * goes wrong stays what it was.
 */
export class StillUsedError extends Error {
  override readonly name = "StillUsedError";

  constructor(options?: ErrorOptions) {
    super("Other records still use one of these.", options);
  }
}

/**
 * A row that could not come back, because another holds a value only one may.
 *
 * Thrown by an adapter from `restore`, for the reason the one above exists: a
 * reader can change the other row, or leave this one where it is.
 */
export class AlreadyTakenError extends Error {
  override readonly name = "AlreadyTakenError";

  constructor(options?: ErrorOptions) {
    super("Another record holds a value only one may have.", options);
  }
}

export interface DataAdapter {
  /** Resolved once at bootstrap and cached; never called on a hot path. */
  ir(): Ir;
  meta(model: string): ModelMeta;
  /**
   * A page, in a total order.
   *
   * The order has to end on something unique — the primary key will do — even
   * when `sort` is empty or names a column with repeated values. Two pages are
   * two queries, so without that a row comes back on both and another on
   * neither, and the reader never learns which. It is the adapter's to add,
   * because it is the adapter that knows what the database guarantees.
   */
  findMany(query: Query): Promise<Page>;
  /**
   * The values one set of rows works out to, keyed as the caller asked for
   * them.
   *
   * One call rather than one per function, so that a footer's count, total,
   * average and range are four answers over the same rows instead of four
   * reads that can disagree. How few statements that becomes is the
   * adapter's; what it may not do is answer from more than one set of rows.
   *
   * An aggregation the model cannot bear is refused rather than sent on. The
   * boot is where a declaration is caught, and this is the second door: a
   * `sum` of a date reaching the database comes back as whatever the driver
   * says about a function that does not exist.
   */
  aggregate(query: AggregateQuery): Promise<AggregateResult>;
  /**
   * How many rows sit under each value of one column.
   *
   * Narrowed like any read, so the groups are of the rows a filter left. What
   * bounds it is the caller's: a page asks only about the keys its own rows
   * hold, which is at most as many groups as it has rows, so there is no limit
   * here for anybody to pick or to get wrong.
   *
   * Rows holding nothing in that column come back as a group keyed `null`
   * rather than as no group at all.
   */
  groupBy(query: GroupQuery): Promise<readonly GroupCount[]>;
  findOne(model: string, id: Id, options?: ReadOptions): Promise<Row | null>;
  create(model: string, data: WriteTree): Promise<Row>;
  /**
   * Throws a `StillUsedError` where the write destroys a row that others point
   * at, a repeater's for instance, and writes nothing.
   */
  update(model: string, id: Id, data: WriteTree): Promise<Row>;
  /**
   * Marks the rows deleted on a soft-deleting model, and destroys them on every
   * other one.
   *
   * The verb a panel offers means what a reader means by it, and destroying is
   * a second decision with a name of its own. A model with no `deletedAt` has
   * nothing to mark, so this is what it always was.
   */
  delete(model: string, ids: readonly Id[]): Promise<number>;
  /**
   * Destroys the rows, on every model, marked or not.
   *
   * Where a cascade happens: the database follows its own, because this one is
   * a real delete. Nothing follows a mark.
   *
   * Throws a `StillUsedError` where the database keeps a row that others point
   * at, and destroys none of them.
   */
  forceDelete(model: string, ids: readonly Id[]): Promise<number>;
  /**
   * Clears the mark. Answers how many rows it lifted, which is not how many
   * were asked for — one already live was never marked.
   *
   * May fail on a unique column: an address a hidden row still holds can have
   * been taken while it was hidden. That is an `AlreadyTakenError`, to report
   * and not to work around, and it lifts none of them.
   */
  restore(model: string, ids: readonly Id[]): Promise<number>;

  /**
   * Joins rows to one other row, and unjoins them.
   *
   * For a relation whose join table belongs to neither model: there is no
   * column to write, so this is not an update with a value in it. The row is
   * untouched either way — what changes is whether it is joined.
   *
   * Both are asked to be idempotent. Attaching what is already attached and
   * detaching what is not are the two things a reader does by pressing twice,
   * and neither is an error.
   */
  attach(
    model: string,
    id: Id,
    relation: string,
    targets: readonly Id[],
  ): Promise<void>;
  detach(
    model: string,
    id: Id,
    relation: string,
    targets: readonly Id[],
  ): Promise<void>;
  /** Must roll back entirely if any nested write fails (milestone A3). */
  transaction<T>(fn: (tx: DataAdapter) => Promise<T>): Promise<T>;
}
