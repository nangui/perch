/**
 * What `.unique()` asks of the database, and where it may be asked.
 *
 * A check and not a guarantee: two requests arriving together both pass it, and
 * the column's own constraint is what holds. This is what turns the ordinary
 * case into a message on a field rather than a write that fails.
 */
import type {
  Complaint,
  Component,
  DataAdapter,
  Row,
  UniqueRequest,
} from "@perchjs/core";
import { findModel, findRelation, TextInput } from "@perchjs/core";

export type TakenFinder = (request: UniqueRequest) => Promise<readonly boolean[]>;

/**
 * Spreadable where a form is about to be written: nothing without an adapter.
 *
 * Only there. A page being drawn or a field being typed in writes nothing, and
 * asking on each of those would spend a query per keystroke on an answer the
 * save has to ask for again.
 */
export function withUniqueness(
  data: DataAdapter | null,
  model: string,
): { findTaken?: TakenFinder } {
  if (data === null) return {};
  const adapter = data;

  // Scoped to one request. Admission resolves a form until it settles, and
  // every pass asks the same thing.
  const read = new Map<string, Promise<readonly Row[]>>();

  return {
    findTaken: async ({ relations, field, values }) => {
      const owner = modelAt(adapter, model, relations);
      // Not a column, so no row can hold it. The boot has already refused a
      // written field naming none.
      if (owner === undefined || !adapter.meta(owner).fields.some(named(field))) {
        return values.map(() => false);
      }

      const wanted = [...new Set(values.map((one) => one.value))];
      const question = JSON.stringify([owner, field, wanted.map(String)]);
      let rows = read.get(question);
      if (rows === undefined) {
        rows = holders(adapter, owner, field, wanted);
        read.set(question, rows);
      }

      const key = adapter.meta(owner).primaryKey.name;
      const found = await rows;
      return values.map(({ value, record }) =>
        found.some(
          (row) =>
            // One value was asked about, so every row that came back holds it,
            // whatever the column makes of its case.
            (wanted.length === 1 || String(row[field]) === String(value)) &&
            (record === undefined || String(row[key]) !== String(record[key])),
        ),
      );
    },
  };
}

async function holders(
  adapter: DataAdapter,
  model: string,
  field: string,
  wanted: readonly unknown[],
): Promise<readonly Row[]> {
  const { rows } = await adapter.findMany({
    model,
    clauses: [
      wanted.length === 1
        ? { path: field, operator: "equals", value: wanted[0] }
        : { path: field, operator: "in", value: wanted },
    ],
    // A row marked as deleted still holds its value as far as the column is
    // concerned, and the write would be refused over it.
    deleted: "with",
    // Two are enough to know somebody other than the row being edited has it.
    ...(wanted.length === 1 ? { take: 2 } : {}),
  });
  return rows;
}

/** The model a repeater's rows are written to, from the form's own. */
function modelAt(
  adapter: DataAdapter,
  model: string,
  relations: readonly string[],
): string | undefined {
  let current: string | undefined = model;
  for (const name of relations) {
    const owner = findModel(adapter.ir(), current);
    current = owner === undefined ? undefined : findRelation(owner, name)?.targetModel;
    if (current === undefined) return undefined;
  }
  return current;
}

const named =
  (name: string) =>
  (one: { readonly name: string }): boolean =>
    one.name === name;

/**
 * A unique field in a form the panel does not write.
 *
 * What a page or an action does with its values is the author's own, so there
 * is no row to leave out and no table that is certainly the right one. Left
 * alone, the declaration reads like a check and nothing ever makes it.
 */
export function refuseUnique(form: Component, where?: string): readonly Complaint[] {
  return fieldsOf(form).flatMap((field) =>
    field.state.unique === undefined
      ? []
      : [
          {
            field: where === undefined ? field.name : `${where}: ${field.name}`,
            problem:
              "declares `.unique()` in a form the panel does not write, so " +
              "nothing would ask — check it with `.rule()`, or where the " +
              "values are used",
          },
        ],
  );
}

function fieldsOf(component: Component): readonly TextInput[] {
  return component instanceof TextInput
    ? [component]
    : component.children.flatMap(fieldsOf);
}
