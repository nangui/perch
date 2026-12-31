/**
 * A figure a widget answered, formatted where the locale is.
 *
 * Shared by a card's number and a chart's values, because it is one question,
 * and an amount that reads one way on a card and another in the chart under it
 * reads as two amounts.
 */
import type { StatNode } from "@perchjs/core";

export type Figure = Pick<StatNode, "value" | "format" | "currency" | "decimals">;

/**
 * What it says.
 *
 * A dash for nothing rather than a nought, because that is what the aggregate
 * meant: an empty set has no average, and a nought would be an answer.
 */
export function reads(stat: Figure): string {
  const value = stat.value;
  if (value === null) return "—";

  // Neither a number nor text. A `Stat` may hold a `Date`, because a minimum
  // over a timestamp column is one, but a card carrying one is refused where
  // the card is answered — and JSON has no date to send anyway. So this is the
  // branch the type leaves open and the wire never takes.
  if (typeof value !== "number" && typeof value !== "string") return String(value);

  if (stat.format === "money") {
    return formatted(value, {
      style: "currency",
      // An absent currency is a declaration half made. Formatting without one
      // throws, so it falls through to the digits rather than taking the card
      // down over a missing word.
      currency: stat.currency ?? "",
    });
  }

  if (stat.format === "numeric") {
    return formatted(value, {
      ...(stat.decimals === undefined
        ? {}
        : {
            minimumFractionDigits: stat.decimals,
            maximumFractionDigits: stat.decimals,
          }),
    });
  }

  return String(value);
}

/**
 * Formatted, or the digits as they came.
 *
 * Two ways this is asked to format something it cannot. A currency code that
 * is not one throws, and so does a fraction count outside what Intl allows —
 * both arrive from a declaration nothing validated. And a value that is a
 * string is a `Decimal` or a `BigInt`, which is why it is a string at all:
 * neither survives a double, so it is handed over as digits rather than
 * converted on the way.
 */
export function formatted(
  value: number | string,
  options: Intl.NumberFormatOptions,
): string {
  try {
    const formatter = new Intl.NumberFormat(undefined, options);
    if (typeof value === "number") return formatter.format(value);
    const digits = asLiteral(value);
    return digits === undefined ? value : formatter.format(digits);
  } catch {
    return String(value);
  }
}

/** A string Intl will read as a number, which a decimal column answers with. */
function asLiteral(value: string): Intl.StringNumericLiteral | undefined {
  return /^[+-]?\d+(?:\.\d+)?$/.test(value)
    ? (value as Intl.StringNumericLiteral)
    : undefined;
}
