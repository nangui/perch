/**
 * Loading what a `Select.relationship()` declares.
 *
 * Core says what it needs and cannot fetch it; this answers, because it holds
 * the IR and an adapter. Everything here comes from code — a relation name and
 * a label field written by the developer, never from a request — so a mistake
 * is named out loud rather than swallowed. The silence the trust boundary owes
 * a client is owed to nobody here.
 */
import type {
  Clause,
  DataAdapter,
  Id,
  ModelMeta,
  Option,
  OptionsRequest,
  RelationMeta,
  Row,
} from "@perchjs/core";
import { findField, findModel, findRelation } from "@perchjs/core";
import { heldKey } from "./record-id.js";

export type OptionLoader = (request: OptionsRequest) => Promise<readonly Option[]>;

/** What the declaration resolves to, once the IR has been consulted. */
interface Target {
  readonly relation: RelationMeta;
  readonly model: ModelMeta;
  readonly valueField: string;
  readonly labelField: string;
}

/**
 * One query per relationship field, listing the target rows by label.
 *
 * `optionsLimit` caps it: a relation with 50k rows is not a dropdown, and
 * loading it to render one would be the same mistake as filtering it in the
 * browser. Narrowing past that cap is what `.searchable()` is for.
 */
export function optionLoader(
  data: DataAdapter | null,
  model: string,
): OptionLoader | undefined {
  if (data === null) return undefined;

  // Scoped to one request, and no wider. Admission resolves the same form up
  // to five times before it settles, and the live route resolves it again to
  // answer; every one of those passes wants the same list, and asking the
  // database each time would spend five queries to receive one answer.
  const lists = new Map<string, Promise<readonly Option[]>>();
  const singles = new Map<string, Promise<readonly Option[]>>();

  return async ({ relations = [], relationship, limit, selected, together, term }) => {
    const owner = rowModel(data, model, relations);
    const { list, several } = optionReader(data, owner);
    const from = `${owner}|${relationship.name}|${relationship.labelField}|`;
    const key =
      `${from}${String(limit)}|` +
      // Told apart on purpose: no term asks for the window, and an empty term
      // is a search for nothing. They are not the same question.
      (term === undefined ? `-` : `t${term}`);
    const options = await memo(lists, key, () => list(relationship, limit, term));

    // A select carries its value in a URL and gets it back as text, so `2` and
    // `"2"` are the same choice here. Comparing them strictly would fetch a row
    // already on the list and show the reader two of it.
    const listed = new Set(options.map((option) => String(option.value)));
    const outside = (value: unknown): value is string | number =>
      // A cleared select holds `""`, which is the absence of a choice and not a
      // key to go looking for. Whitespace counts as cleared for the same reason.
      (typeof value === "number" ||
        (typeof value === "string" && value.trim() !== "")) &&
      !listed.has(String(value));
    if (!outside(selected)) return options;

    // The cap made the list a window, and this row is outside it. Without this
    // the select renders holding a value its own options do not contain, the
    // browser shows whatever came first, and saving rewrites a field the reader
    // never touched.
    //
    // With what the other rows of a repeater hold, where it is in one: a form
    // of fifty lines asks once for the fifty rather than fifty times for one.
    const wanted = [
      ...new Map(
        [selected, ...(together ?? [])]
          .filter(outside)
          .map((value) => [String(value), value]),
      ).values(),
    ];
    const found = await memo(
      singles,
      from + JSON.stringify(wanted.map(String).sort()),
      () => several(relationship, wanted),
    );
    const own = found.find((option) => String(option.value) === String(selected));
    return own === undefined ? options : [own, ...options];
  };
}

/**
 * The model a repeater's rows are, from the form's own.
 *
 * A form nobody writes may repeat something that is no relation, in an action's
 * dialog or on a page of its own. Its rows are about nothing, and what a select
 * in them names is a relation of the model the form is for.
 */
function rowModel(
  data: DataAdapter,
  model: string,
  relations: readonly string[],
): string {
  return relations.reduce((current, name) => {
    const owner = findModel(data.ir(), current);
    return (
      (owner === undefined ? undefined : findRelation(owner, name)?.targetModel) ??
      current
    );
  }, model);
}

/** A row to choose, with its key as a link writes it. */
export interface FilterChoice {
  readonly value: string;
  readonly label: string;
}

/** The reads behind every list of choices: a window of them, and the ones held. */
export function optionReader(
  adapter: DataAdapter,
  model: string,
): {
  readonly list: (
    relationship: OptionsRequest["relationship"],
    limit: number,
    term: string | undefined,
  ) => Promise<readonly Option[]>;
  readonly one: (
    relationship: OptionsRequest["relationship"],
    selected: string | number,
  ) => Promise<Option | undefined>;
  readonly several: (
    relationship: OptionsRequest["relationship"],
    selected: readonly (string | number)[],
  ) => Promise<readonly Option[]>;
} {
  return { list, one, several };

  async function list(
    relationship: OptionsRequest["relationship"],
    limit: number,
    term: string | undefined,
  ): Promise<readonly Option[]> {
    const target = resolve(relationship);
    const page = await adapter.findMany({
      model: target.relation.targetModel,
      take: limit,
      sort: [{ path: target.labelField, direction: "asc" }],
      // Nobody reads how many there are, and counting a table is a read.
      count: false,
      // The label field and nothing else. Which columns a search touches is an
      // authorization decision, and it is settled from the declaration rather
      // than from anything that arrived.
      ...(term === undefined ? {} : { search: { term, paths: [target.labelField] } }),
    });
    return page.rows.flatMap((row) => option(row, target));
  }

  /** The one row the window left out, fetched by the value the form holds. */
  async function one(
    relationship: OptionsRequest["relationship"],
    selected: string | number,
  ): Promise<Option | undefined> {
    return (await several(relationship, [selected]))[0];
  }

  async function several(
    relationship: OptionsRequest["relationship"],
    selected: readonly (string | number)[],
  ): Promise<readonly Option[]> {
    const target = resolve(relationship);
    // A form returns `"2"` for a key the database stores as `2`, and compared
    // against text an Int column does not answer: it refuses.
    const values = selected.flatMap((one) => {
      const value = keyIn(target.model, target.valueField, one);
      return value === null ? [] : [value];
    });
    if (values.length === 0) return [];
    const clause: Clause =
      values.length === 1
        ? { path: target.valueField, operator: "equals", value: values[0] }
        : { path: target.valueField, operator: "in", value: values };
    const page = await adapter.findMany({
      model: target.relation.targetModel,
      clauses: [clause],
      take: values.length,
      count: false,
    });
    return page.rows.flatMap((row) => option(row, target));
  }

  function resolve(relationship: OptionsRequest["relationship"]): Target {
    const owner = expect(
      findModel(adapter.ir(), model),
      `Model \`${model}\` is not in the IR`,
    );
    const relation = expect(
      findRelation(owner, relationship.name),
      `\`${model}\` declares no relation \`${relationship.name}\``,
    );
    // The relation's own shape first: a composite key is wrong whatever the
    // target turns out to be.
    const valueField = single(relation, model);
    const target = expect(
      findModel(adapter.ir(), relation.targetModel),
      `Model \`${relation.targetModel}\` is not in the IR`,
    );
    // Checked before the query rather than after: sorting on a column that is
    // not there fails in the database, and that error names the driver rather
    // than the line that has the typo in it.
    expect(
      findField(target, relationship.labelField),
      `\`${relation.targetModel}\` has no field \`${relationship.labelField}\`, ` +
        `which \`${model}.${relationship.name}\` labels its options by`,
    );

    return {
      relation,
      model: target,
      valueField,
      labelField: relationship.labelField,
    };
  }

  function option(row: Row, target: Target): readonly Option[] {
    const id = row[target.valueField];
    // A row with no key is nothing a reader could pick, and it is the only case
    // here that is the data's doing rather than the declaration's.
    if (id === null || id === undefined) return [];
    if (typeof id !== "string" && typeof id !== "number") {
      throw new Error(
        `\`${target.relation.targetModel}.${target.valueField}\` is not a string ` +
          `or a number, and a select carries its value in a URL`,
      );
    }

    // An empty label leaves the key, which at least identifies the row.
    const label = row[target.labelField];
    if (label === null || label === undefined)
      return [{ value: id, label: String(id) }];
    // Named rather than excluded: `symbol` throws when stringified and a
    // function prints its own source, so the accepted shapes are listed.
    if (typeof label === "string") return [{ value: id, label }];
    if (
      typeof label === "number" ||
      typeof label === "boolean" ||
      typeof label === "bigint"
    ) {
      return [{ value: id, label: String(label) }];
    }
    throw new Error(
      `\`${target.relation.targetModel}.${target.labelField}\` holds no text, ` +
        `and \`${model}.${target.relation.name}\` labels its options by it`,
    );
  }
}

/**
 * Where a relation's rows live, and which of their columns a select carries.
 *
 * The same two facts `optionLoader` resolves before every query, needed by the
 * route that writes one of those rows. Read from the IR both times rather than
 * assumed to be the primary key: a relation may point at any unique column, and
 * a route guessing wrong would answer with an option whose value selects
 * nothing.
 */
export function optionTarget(
  data: DataAdapter,
  model: string,
  relation: string,
): { readonly model: string; readonly valueField: string } {
  const owner = expect(
    findModel(data.ir(), model),
    `Model \`${model}\` is not in the IR`,
  );
  const found = expect(
    findRelation(owner, relation),
    `\`${model}\` declares no relation \`${relation}\``,
  );
  return { model: found.targetModel, valueField: single(found, model) };
}

function memo<T>(
  store: Map<string, Promise<T>>,
  key: string,
  make: () => Promise<T>,
): Promise<T> {
  const known = store.get(key);
  if (known !== undefined) return known;
  const asked = make();
  store.set(key, asked);
  return asked;
}

/** A key read out of a link, for one relation of one model. */
export type KeyReader = (relation: string, raw: string | number) => Id | null;

/**
 * What a relation's key is, whether or not a row answers to it.
 *
 * Read from the schema and not from the list of choices. A row deleted since a
 * link was made is on no list, and the link still says which one it meant.
 */
export function keyReader(data: DataAdapter, model: string): KeyReader {
  return (relation, raw) => {
    const target = optionTarget(data, model, relation);
    return keyIn(findModel(data.ir(), target.model), target.valueField, raw);
  };
}

function keyIn(
  model: ModelMeta | undefined,
  path: string,
  raw: string | number,
): Id | null {
  const field = model === undefined ? undefined : findField(model, path);
  return heldKey(field?.type ?? "String", raw);
}

/** A composite key has no single value a `<select>` could carry. */
function single(
  relation: { referencedFields: readonly string[]; name: string },
  model: string,
): string {
  const [first, ...rest] = relation.referencedFields;
  if (first === undefined || rest.length > 0) {
    throw new Error(
      `\`${model}.${relation.name}\` points at ${String(relation.referencedFields.length)} ` +
        `fields, and a select carries one value`,
    );
  }
  return first;
}

function expect<T>(found: T | undefined, message: string): T {
  if (found === undefined) throw new Error(message);
  return found;
}

/** Spreadable at a `resolveSchema` call: nothing when there is no adapter. */
export function withOptions(
  data: DataAdapter | null,
  model: string,
): { loadOptions?: OptionLoader } {
  const load = optionLoader(data, model);
  return load === undefined ? {} : { loadOptions: load };
}
