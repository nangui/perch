/**
 * What a row is allowed to carry to a client.
 *
 * Every route that answers with row data goes through here, reads and writes
 * alike — which is why it is not in `records-query.ts`, whose subject is a
 * query string arriving.
 *
 * The rule is the one `serialise.ts` states for a form and this repository had
 * to learn twice for a row: hiding on the client is a leak, and what the client
 * never receives cannot leak. A row is rebuilt from the keys that were
 * declared, never filtered on arrival.
 */
import type { Ir, Row, Table } from "@perchjs/core";
import { columnPaths, findModel } from "@perchjs/core";

/**
 * The paths a client may receive: the ones its columns name, and the key it
 * addresses rows by.
 *
 * Whole paths, so `author.name` admits one column of the author and not the
 * author. Loading a relation reads the entire related row, and naming one of
 * its columns says nothing about the others.
 *
 * Without a table the default is the pair the sort allowlist already uses: the
 * key, and the label a human reads the row by. Declaring a table widens both,
 * and nothing else does.
 */
export function visibleKeys(
  model: string,
  ir: Ir,
  table: Table | undefined,
): ReadonlySet<string> {
  const meta = findModel(ir, model);
  const key = meta?.primaryKey.name;

  if (table === undefined) {
    return new Set([key, meta?.labelField].filter((n): n is string => n !== undefined));
  }
  return new Set(
    [...columnPaths(table), key].filter((n): n is string => n !== undefined),
  );
}

/** Nothing else crosses. A row is rebuilt, never merely hidden. */
export function project(
  rows: readonly Row[],
  paths: ReadonlySet<string>,
): readonly Row[] {
  const shape = shapeOf(paths);
  return rows.map((row) => rebuild(row, shape));
}

export function projectOne(row: Row, paths: ReadonlySet<string>): Row {
  return rebuild(row, shapeOf(paths));
}

/** What to keep at each key: the whole value, or only what is under it. */
type Shape = Map<string, Shape | "whole">;

/** Worked out once for a page, rather than splitting every path on every row. */
function shapeOf(paths: ReadonlySet<string>): Shape {
  const shape: Shape = new Map();
  for (const path of paths) {
    const segments = path.split(".");
    const last = segments.pop() ?? path;
    let level = shape;
    for (const segment of segments) {
      const held = level.get(segment);
      // A boot refuses a column that stops on a relation, so nothing is both
      // kept whole and gone through. Were it, the narrower path is the one held.
      const under =
        held === undefined || held === "whole"
          ? new Map<string, Shape | "whole">()
          : held;
      level.set(segment, under);
      level = under;
    }
    if (!level.has(last)) level.set(last, "whole");
  }
  return shape;
}

function rebuild(row: Row, shape: Shape): Row {
  const out: Record<string, unknown> = {};
  for (const [key, under] of shape) {
    if (key in row) out[key] = under === "whole" ? row[key] : cut(row[key], under);
  }
  return out;
}

/** A related row, or a list of them. An absent one stays absent. */
function cut(held: unknown, shape: Shape): unknown {
  if (Array.isArray(held)) return held.map((one) => cut(one, shape));
  if (typeof held !== "object" || held === null) return held;
  return rebuild(held as Row, shape);
}
