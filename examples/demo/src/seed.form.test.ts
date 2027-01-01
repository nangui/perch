/**
 * Every row the demo is seeded with can be saved as it is.
 *
 * Opening a record, changing a word and pressing Save is the first thing a
 * visitor does. The seed writes straight to the tables and no rule of the
 * forms is asked about it, so a seeded value a form refuses is found there, on
 * a field the visitor never touched.
 */
import type { Row, Schema } from "@perchjs/core";
import { resolveSchema } from "@perchjs/core";
import { describe, expect, it } from "vitest";
import { ObserversResource } from "./observers.resource.js";
import { Seed } from "./seed.js";
import { SitesResource } from "./sites.resource.js";
import { SpeciesResource } from "./species.resource.js";

/** What the seed creates one at a time, by model. */
async function seeded(): Promise<Record<string, Row[]>> {
  const rows: Record<string, Row[]> = { species: [], observer: [], site: [] };
  const table = (name: string): object => ({
    deleteMany: () => Promise.resolve(),
    createMany: () => Promise.resolve(),
    create: ({ data }: { data: Row }) => {
      const row = { id: (rows[name]?.length ?? 0) + 1, ...data };
      rows[name]?.push(row);
      return Promise.resolve(row);
    },
  });
  const tx = Object.fromEntries(
    ["species", "observer", "site", "sighting"].map((name) => [name, table(name)]),
  );
  const client = { $transaction: (run: (held: object) => unknown) => run(tx) };
  await new Seed(client as never).restore();
  return rows;
}

describe("a row the demo starts with", () => {
  it.each<[string, () => Schema]>([
    ["species", () => new SpeciesResource().form()],
    ["observer", () => new ObserversResource().form()],
    ["site", () => new SitesResource().form()],
  ])("is one its own form accepts: %s", async (name, form) => {
    const rows = (await seeded())[name] ?? [];
    expect(rows.length).toBeGreaterThan(0);

    for (const record of rows) {
      const { errors } = await resolveSchema(form(), record, {
        operation: "edit",
        user: null,
        record,
      });
      expect(errors, JSON.stringify(record)).toEqual({});
    }
  });
});
