/**
 * A row id, as the adapter expects it.
 *
 * One arrives from a URL segment and is always a string; another arrives in a
 * JSON body and keeps whatever type it was sent as. An adapter that compares
 * strictly — which a typed client does — finds the row for one and not the
 * other, so the panel settles the type here, from what the model says its key
 * is.
 *
 * `null` means no row can have that key. The caller answers 404, the same as
 * for a row that is simply absent: handing the adapter a malformed key would
 * raise instead, and a 500 where a 404 belongs tells a caller that the key it
 * guessed was the wrong *shape* rather than the wrong value.
 */
import type { DataAdapter, Id, ScalarType } from "@perchjs/core";

const FRACTIONAL = new Set<ScalarType>(["Float", "Decimal"]);

/** What PostgreSQL keeps in an `integer`, and in a `bigint`. */
const INT_MAX = 2 ** 31 - 1;
const BIGINT_MAX = 2n ** 63n - 1n;

export function recordId(
  data: DataAdapter,
  model: string,
  raw: string | number,
): Id | null {
  return heldKey(data.meta(model).primaryKey.type, raw);
}

/**
 * A key as its column holds it, or `null` where no row could have it.
 *
 * Asked of any column a key points at and not only of a primary one: a choice
 * among the rows of another table carries a key too, out of a link or a form.
 */
export function heldKey(type: ScalarType, raw: string | number): Id | null {
  if (type !== "Int" && type !== "BigInt" && !FRACTIONAL.has(type)) {
    const key = String(raw);
    // A null character is one no column holds, and asking for it raises.
    return key === "" || key.includes("\u0000") ? null : key;
  }

  // `Number("")` and `Number(" ")` are 0, which would quietly look up row zero.
  if (typeof raw === "string" && raw.trim() === "") return null;

  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  if (FRACTIONAL.has(type)) return value;
  if (!Number.isInteger(value)) return null;
  if (type === "Int") return value > INT_MAX || value < -INT_MAX - 1 ? null : value;
  if (Number.isSafeInteger(value)) return value;

  // Past what a number holds, the digits are the key: rounded, they are the
  // key of another row.
  if (typeof raw !== "string" || !/^-?\d+$/.test(raw.trim())) return null;
  const digits = BigInt(raw);
  return digits > BIGINT_MAX || digits < -BIGINT_MAX - 1n ? null : digits.toString();
}
