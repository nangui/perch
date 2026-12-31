/**
 * What a list looks like as a file.
 *
 * Values and not their presentation. A list writes an amount the way its reader
 * expects to see one; a file is read by a program that wants to add it up. So
 * a number has a full stop and no grouping, a date is one a spreadsheet takes
 * for a date, and an empty cell is empty.
 *
 * The one thing changed on purpose is a text that a spreadsheet would run.
 * What a row holds was typed by somebody, often a stranger, and the file is
 * opened by a colleague who trusts it.
 */
import type { Column, PresentContext } from "./column.js";
import type { Row } from "./data-adapter.js";
import type { Ir, ScalarType } from "./ir.js";
import { resolvePath } from "./path.js";
import type { Table } from "./table.js";
import { titled } from "./titled.js";

export interface CsvRequest {
  readonly ir: Ir;
  readonly model: string;
  /** Already narrowed to the columns its reader is given. */
  readonly table: Table;
  /** With every computed cell worked out. */
  readonly rows: readonly Row[];
  /** What stands between two cells. A comma unless told otherwise. */
  readonly delimiter?: string;
  readonly context?: PresentContext;
}

/** Without it Excel reads UTF-8 as something else, and accents with it. */
const BYTE_ORDER_MARK = "\uFEFF";

const NUMBERS: ReadonlySet<ScalarType> = new Set(["Int", "BigInt", "Float", "Decimal"]);

/** Digits and nothing else a spreadsheet could work out. */
const PLAIN_NUMBER = /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i;

const ONLY_A_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What a formula starts with, the full-width forms included. */
const RUNS = /^[=+\-@\t\r\n＝＋－＠]/;

export function writeCsv(request: CsvRequest): string {
  const { table, rows, context = {} } = request;
  const delimiter = request.delimiter ?? ",";
  const written = table.state.columns.flatMap((column) =>
    column.exportedPaths.map((path) => lane(request, column, path, context)),
  );

  const lines = [
    written.map((one) => harmless(one.heading)),
    ...rows.map((row) => written.map((one) => one.cell(row))),
  ];
  return (
    BYTE_ORDER_MARK +
    lines
      .map(
        (cells) => `${cells.map((one) => quoted(one, delimiter)).join(delimiter)}\r\n`,
      )
      .join("")
  );
}

/** One column of the file: its heading, and how a row fills it. */
interface Lane {
  readonly heading: string;
  readonly cell: (row: Row) => string;
}

function lane(
  request: CsvRequest,
  column: Column,
  path: string,
  context: PresentContext,
): Lane {
  const { state } = column;
  const main = path === state.path;
  const type = state.value === undefined ? typeOf(request, path) : undefined;
  const isDay = main && state.format === "date";
  const isDate = isDay || type === "DateTime" || (main && state.format === "dateTime");
  const zone = (main ? state.timezone : undefined) ?? "UTC";
  const wall = clockIn(zone);
  const clock = isDay ? (instant: Date) => wall(instant).slice(0, 10) : wall;
  const segments = path.split(".");
  const name = (main ? state.label : undefined) ?? titled(path);

  const text = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    if (value instanceof Date) return clock(value);
    if (typeof value === "string") {
      // A day already, which no zone may move.
      if (isDay && ONLY_A_DAY.test(value)) return value;
      if (isDate) {
        const read = new Date(value);
        if (!Number.isNaN(read.getTime())) return clock(read);
      }
      return type !== undefined && NUMBERS.has(type) && PLAIN_NUMBER.test(value)
        ? value
        : harmless(value);
    }
    if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
    if (typeof value === "boolean" || typeof value === "bigint") return String(value);
    return harmless(document(value));
  };

  return {
    // A day is the same day everywhere, so there is no zone to name.
    heading: isDate && !isDay ? `${name} (${zone})` : name,
    cell: (row) => {
      const held = at(row, segments);
      const value = column.exported(
        main && (held === null || held === undefined) ? state.default : held,
        context,
      );
      if (!Array.isArray(value)) return text(value);
      // Judged once joined as well: a list of numbers is a text by then, and
      // what matters is what the cell starts with.
      const several = value.map(text).join(", ");
      return value.length > 1 ? harmless(several) : several;
    },
  };
}

/** What the schema says is there, or nothing for a path it does not have. */
function typeOf(request: CsvRequest, path: string): ScalarType | undefined {
  try {
    return resolvePath(request.ir, request.model, path).field.type;
  } catch {
    return undefined;
  }
}

/** The value at a path. A path through a relation to many stops the boot. */
function at(held: unknown, segments: readonly string[]): unknown {
  const [head, ...rest] = segments;
  if (head === undefined) return held;
  if (typeof held !== "object" || held === null) return undefined;
  return at((held as Row)[head], rest);
}

/**
 * A number that prints itself, or a document.
 *
 * A `Decimal` arrives as an object that knows its own digits and writes a very
 * small one as `1e-8` unless it is asked for plain notation.
 */
function document(value: unknown): string {
  const { toFixed } = value as { toFixed?: unknown };
  if (typeof toFixed === "function") return String(toFixed.call(value));
  return JSON.stringify(value);
}

/**
 * An instant as `2026-12-31 22:05:00`, on one zone's wall.
 *
 * The formatter is made once for a column. Made for each cell it would be most
 * of what an export costs.
 */
function clockIn(zone: string): (instant: Date) => string {
  const valid = (write: (instant: Date) => string) => (instant: Date) =>
    Number.isNaN(instant.getTime()) ? "" : write(instant);
  if (zone === "UTC") {
    return valid((instant) => instant.toISOString().slice(0, 19).replace("T", " "));
  }

  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  return valid((instant) => {
    const parts = new Map(
      format.formatToParts(instant).map((part) => [part.type, part.value]),
    );
    const of = (type: Intl.DateTimeFormatPartTypes): string => parts.get(type) ?? "";
    return (
      `${of("year")}-${of("month")}-${of("day")} ` +
      `${of("hour")}:${of("minute")}:${of("second")}`
    );
  });
}

/** An apostrophe is how a spreadsheet is told that what follows is text. */
function harmless(text: string): string {
  return RUNS.test(text) ? `'${text}` : text;
}

function quoted(text: string, delimiter: string): string {
  return text.includes(delimiter) || /["\r\n]/.test(text)
    ? `"${text.replaceAll('"', '""')}"`
    : text;
}
