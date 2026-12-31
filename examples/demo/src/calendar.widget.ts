/**
 * How many sightings each month, and how many of them somebody confirmed.
 *
 * Two questions a month, because the port gathers rows by a column's own value
 * and a timestamp has one for each row. Six months is twelve small counts. A
 * chart by day would want a table of totals instead.
 */
import { Inject, Injectable } from "@nestjs/common";
import type { Clause, DataAdapter } from "@perchjs/core";
import { Chart } from "@perchjs/core";
import type { ChartWidget } from "@perchjs/nest";
import { PANEL_DATA_ADAPTER, PanelWidget } from "@perchjs/nest";

/** As far back as the seed goes. */
const MONTHS = 6;

@Injectable()
@PanelWidget({ name: "calendar", sort: 3, columnSpan: 2 })
export class CalendarWidget implements ChartWidget {
  readonly #data: DataAdapter;

  constructor(@Inject(PANEL_DATA_ADAPTER) data: DataAdapter) {
    this.#data = data;
  }

  async chart(): Promise<Chart> {
    const months = recentMonths(new Date());
    const confirmed: Clause = { path: "confirmed", operator: "equals", value: true };

    const [seen, checked] = await Promise.all([
      Promise.all(months.map((month) => this.#count(month))),
      Promise.all(months.map((month) => this.#count(month, confirmed))),
    ]);

    return Chart.make("Sightings by month", "area")
      .description("The last six months")
      .labels(months.map(({ label }) => label))
      .series("Seen", seen)
      .series("Confirmed", checked);
  }

  async #count(month: Month, ...also: readonly Clause[]): Promise<number> {
    const { rows } = await this.#data.aggregate({
      model: "Sighting",
      clauses: [
        { path: "seenAt", operator: "gte", value: month.from },
        { path: "seenAt", operator: "lt", value: month.until },
        ...also,
      ],
      aggregations: { rows: { fn: "count" } },
    });
    return Number(rows ?? 0);
  }
}

interface Month {
  readonly label: string;
  readonly from: Date;
  readonly until: Date;
}

/** The months up to this one, oldest first, in UTC as the rows are. */
export function recentMonths(now: Date): readonly Month[] {
  const start = (back: number): Date =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));

  return Array.from({ length: MONTHS }, (_, at) => {
    const from = start(MONTHS - 1 - at);
    return {
      from,
      until: start(MONTHS - 2 - at),
      label: from.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }),
    };
  });
}
