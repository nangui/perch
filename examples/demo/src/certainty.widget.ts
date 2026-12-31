/**
 * How sure the observers were, as shares of the whole.
 *
 * One question, because this one the database gathers itself: the column holds
 * three words, and a group for each is three rows.
 */
import { Inject, Injectable } from "@nestjs/common";
import type { DataAdapter } from "@perchjs/core";
import { Chart } from "@perchjs/core";
import type { ChartWidget } from "@perchjs/nest";
import { PANEL_DATA_ADAPTER, PanelWidget } from "@perchjs/nest";

/** Surest first, which is not the order a database would give them in. */
const CERTAINTIES = ["certain", "probable", "possible"] as const;

@Injectable()
@PanelWidget({ name: "certainty", sort: 4, columnSpan: 2 })
export class CertaintyWidget implements ChartWidget {
  readonly #data: DataAdapter;

  constructor(@Inject(PANEL_DATA_ADAPTER) data: DataAdapter) {
    this.#data = data;
  }

  async chart(): Promise<Chart> {
    const groups = await this.#data.groupBy({ model: "Sighting", by: "certainty" });
    const total = (certainty: string): number =>
      groups.find((group) => group.key === certainty)?.total ?? 0;

    return Chart.make("How sure they were", "doughnut")
      .description("Every sighting on the list")
      .labels(CERTAINTIES)
      .series("Sightings", CERTAINTIES.map(total));
  }
}
