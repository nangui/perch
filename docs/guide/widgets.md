---
title: Widgets
---

# Widgets

What a dashboard is made of: cards with a number on them, and charts.

A widget is a class the container builds, so it injects whatever holds its numbers. A page
names the ones it draws, and `PanelModule` lists them all under `widgets`.

```ts
import type { Schema } from "@perchjs/core";
import { Schema as Tree } from "@perchjs/core";
import { PanelPage } from "@perchjs/nest";

@PanelPage({ path: "dashboard", widgets: ["orders", "orders-by-status"] })
export class DashboardPage implements PanelPage {
  schema(): Schema {
    return Tree.make([]);
  }
}
```

The page arrives before any number does. Each widget is then asked for on a request of its
own, so a slow one is slow alone, and one that fails says so in its own box.

## Cards

```ts
import { Stat } from "@perchjs/core";
import type { StatsWidget } from "@perchjs/nest";
import { PanelWidget } from "@perchjs/nest";

@PanelWidget({ name: "orders", sort: 1, columnSpan: 2 })
export class OrdersWidget implements StatsWidget {
  stats() {
    return [
      Stat.make("Orders", 1284).icon("tag").description("This month"),
      Stat.make("Revenue", "48210.50").money("EUR"),
    ];
  }
}
```

`sort` places it among the others, and `columnSpan` is how many of the dashboard's four
columns it takes.

## Charts

```ts
import { Inject } from "@nestjs/common";
import type { DataAdapter } from "@perchjs/core";
import { Chart } from "@perchjs/core";
import type { ChartWidget } from "@perchjs/nest";
import { PANEL_DATA_ADAPTER, PanelWidget } from "@perchjs/nest";

@PanelWidget({ name: "orders-by-status", sort: 2, columnSpan: 2 })
export class OrdersByStatusWidget implements ChartWidget {
  constructor(@Inject(PANEL_DATA_ADAPTER) private readonly data: DataAdapter) {}

  async chart(): Promise<Chart> {
    const groups = await this.data.groupBy({ model: "Order", by: "status" });

    return Chart.make("Orders by status", "doughnut")
      .labels(groups.map((group) => String(group.key)))
      .series(
        "Orders",
        groups.map((group) => group.total),
      );
  }
}
```

The kinds are `line`, `area`, `bar`, `pie` and `doughnut`. Call `series` once for each
series, with one value for each label. `null` says there is no value, and a line breaks
there rather than falling to nought. `money`, `numeric` and `description` are the ones a
card has.

A chart is refused, and says why in the server's log, when it holds more than five series,
or a pie more than five slices: nobody tells six colours apart by a legend. Gather the
small ones into one.

Every axis starts from nought. The five colours are tokens, `--perch-chart-1` to
`--perch-chart-5`, and [Styling](/styling) says how to change one.

### Over time

`groupBy` refuses a date, so a chart by month asks one question a month.

```ts
import type { DataAdapter } from "@perchjs/core";
import { Chart } from "@perchjs/core";

export async function ordersByMonth(data: DataAdapter, year: number): Promise<Chart> {
  const months = Array.from({ length: 12 }, (_, at) => new Date(Date.UTC(year, at, 1)));

  const totals = await Promise.all(
    months.map(async (from, at) => {
      const { orders } = await data.aggregate({
        model: "Order",
        clauses: [
          { path: "createdAt", operator: "gte", value: from },
          { path: "createdAt", operator: "lt", value: new Date(Date.UTC(year, at + 1, 1)) },
        ],
        aggregations: { orders: { fn: "count" } },
      });
      return orders ?? null;
    }),
  );

  return Chart.make("Orders", "area")
    .description(String(year))
    .labels(months.map((month) => month.toISOString().slice(0, 7)))
    .series("Orders", totals);
}
```

That is twelve queries, which a dashboard bears. A chart by day over a year would be three
hundred and sixty-five, and it does not: keep the totals in a table of their own and read
that.

## Who may see one

```ts
import { Chart } from "@perchjs/core";
import type { ChartWidget } from "@perchjs/nest";
import { PanelWidget } from "@perchjs/nest";

@PanelWidget({ name: "payroll" })
export class PayrollWidget implements ChartWidget {
  readonly can = {
    viewAny: (user: unknown) => (user as { role?: string } | undefined)?.role === "hr",
  };

  chart() {
    return Chart.make("Payroll", "bar").money("EUR");
  }
}
```

It is asked when the page is served and again when the widget is. Whoever may not see it
is told neither that it exists nor what it is called.
