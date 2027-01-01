/**
 * What a typed number has to be for its column to take it.
 *
 * A form says a field is a number; only the model says how large one may be.
 * Unasked, the database answers instead, and it answers by failing the write:
 * the reader is told the server broke, and not which box to look at.
 */
import type {
  BlankField,
  ColumnValue,
  DataAdapter,
  FieldErrors,
  FieldMeta,
  ScalarType,
} from "@perchjs/core";
import { findModel, findRelation } from "@perchjs/core";
import { heldKey } from "./record-id.js";

export const NUMBERS: ReadonlySet<ScalarType> = new Set<ScalarType>([
  "Int",
  "BigInt",
  "Float",
  "Decimal",
]);

/** What Prisma gives a `Decimal` that declares no size of its own. */
const PRECISION = 65;
const SCALE = 30;

/** Spreadable where a form is about to be written: nothing without an adapter. */
export function withColumns(
  data: DataAdapter | null,
  model: string,
): { misfit?: (one: ColumnValue) => string | undefined } {
  if (data === null) return {};
  return {
    misfit: ({ relations, field, value }) => {
      const owner = modelAt(data, model, relations);
      if (owner === undefined) return undefined;
      const column = findModel(data.ir(), owner)?.fields.find(
        (one) => one.name === field,
      );
      return column === undefined ? undefined : misfitOf(column, value);
    },
  };
}

function misfitOf(column: FieldMeta, value: unknown): string | undefined {
  if (!NUMBERS.has(column.type) || column.isList) return undefined;
  // Anything else is an application's own transform handing over what its
  // client takes, a `Decimal` or a `bigint`.
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  if (typeof value === "string" && value.trim() === "") return undefined;

  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Must be a number.";

  const whole = column.type === "Int" || column.type === "BigInt";
  if (whole && !Number.isInteger(amount)) return "Must be a whole number.";

  const fits = whole
    ? heldKey(column.type, value) !== null
    : column.type === "Float" || withinDigits(column, amount);
  if (fits) return undefined;
  return amount > 0 ? "This number is too large." : "This number is too small.";
}

/**
 * The fields a write leaves empty over a column that takes nothing empty.
 *
 * Asked last, of what is about to be written and not of what was typed: an
 * application may fill a value in on its way, and is never told it is missing
 * before it has had the chance.
 */
export function unfilled(
  data: DataAdapter,
  model: string,
  blanks: readonly BlankField[],
  {
    set,
    given,
  }: {
    /** The form's own columns, once an application has had its say of them. */
    readonly set?: Readonly<Record<string, unknown>>;
    /** A column the address fills, whatever the form holds. */
    readonly given?: string;
  } = {},
): FieldErrors {
  const errors: Record<string, string> = {};
  for (const { path, relations, field, value, created, said } of blanks) {
    const own = relations.length === 0;
    if (own && field === given) continue;
    const owner = modelAt(data, model, relations);
    const column =
      owner === undefined
        ? undefined
        : findModel(data.ir(), owner)?.fields.find((one) => one.name === field);
    if (column === undefined) continue;
    if (!column.isRequired || column.isList || column.isReadOnly) continue;

    const left = own && set !== undefined ? set[field] : value;
    const empty =
      left === undefined
        ? created && !column.hasDefault
        : // Text may well be empty, and a number may not.
          left === null || (left === "" && NUMBERS.has(column.type));
    if (empty) errors[path] = said ?? "This field is required.";
  }
  return errors;
}

/** Rounded to its decimals first, as the column does before it counts digits. */
function withinDigits(column: FieldMeta, amount: number): boolean {
  const scale = column.scale ?? (column.precision === undefined ? SCALE : 0);
  const digits = (column.precision ?? PRECISION) - scale;
  return Number(Math.abs(amount).toFixed(Math.min(scale, 100))) < 10 ** digits;
}

/** The model a repeater's rows are written to, from the form's own. */
export function modelAt(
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
