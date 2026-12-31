/**
 * The months the chart asks about, which a year's turn is the way to get wrong.
 */
import { describe, expect, it } from "vitest";
import { recentMonths } from "./calendar.widget.js";

describe("the months the chart covers", () => {
  it("run up to this one and across the turn of a year", () => {
    const months = recentMonths(new Date("2026-02-28T23:30:00Z"));

    expect(months.map(({ from }) => from.getUTCMonth() + 1)).toEqual([
      9, 10, 11, 12, 1, 2,
    ]);
    expect(months[0]?.from.toISOString()).toBe("2025-09-01T00:00:00.000Z");
    expect(months.at(-1)?.until.toISOString()).toBe("2026-03-01T00:00:00.000Z");
  });

  it("leave no moment out and count none twice", () => {
    const months = recentMonths(new Date("2026-07-31T12:00:00Z"));
    for (const [at, { until }] of months.slice(0, -1).entries()) {
      expect(until).toEqual(months[at + 1]?.from);
    }
  });
});
