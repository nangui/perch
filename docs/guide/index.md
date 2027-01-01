---
layout: home
markdownStyles: false
title: Perch
titleTemplate: An admin panel for NestJS
---

<Landing>
<template #table>

```ts
import { BadgeColumn, CreateAction, DeleteAction, EditAction, ExportAction, ImageColumn, SelectFilter, Table, TextColumn } from "@perchjs/core";

const COLORS = {
  least: "success",
  near: "neutral",
  vulnerable: "warning",
  endangered: "danger",
} as const;

export const table = Table.make()
  .columns([
    ImageColumn.make("photoUrl").label("").circular(),
    TextColumn.make("commonName").searchable().sortable(),
    TextColumn.make("latinName").searchable(),
    TextColumn.make("family").sortable(),
    BadgeColumn.make("status").color(
      (value) => COLORS[value as keyof typeof COLORS],
    ),
  ])
  .filters([
    SelectFilter.make("status").options({
      least: "Least concern",
      near: "Near threatened",
      vulnerable: "Vulnerable",
      endangered: "Endangered",
    }),
  ])
  .headerActions([CreateAction.make(), ExportAction.make()])
  .actions([EditAction.make(), DeleteAction.make()])
  .defaultSort("commonName");
```

</template>
<template #form>

```ts
import { DateTimePicker, Schema, Select, TextInput, Textarea, Toggle } from "@perchjs/core";

export const form = Schema.make([
  Select.make("speciesId")
    .label("Species")
    .relationship("species", "commonName")
    .required(),
  Select.make("observerId")
    .label("Observer")
    .relationship("observer")
    .required(),
  Select.make("siteId")
    .label("Site")
    .relationship("site")
    .required(),
  DateTimePicker.make("seenAt")
    .label("Seen at")
    .required(),
  TextInput.make("count").numeric(1).default(1).required(),
  Select.make("certainty")
    .options({
      certain: "Certain",
      probable: "Probable",
      possible: "Possible",
    })
    .required(),
  Toggle.make("confirmed"),
  Textarea.make("notes"),
]);
```

</template>
<template #dashboard>

```ts
import { Inject } from "@nestjs/common";
import type { DataAdapter } from "@perchjs/core";
import { Chart } from "@perchjs/core";
import type { ChartWidget } from "@perchjs/nest";
import { PANEL_DATA_ADAPTER, PanelWidget } from "@perchjs/nest";

// The ring. Every card is a class like this one.
@PanelWidget({ name: "certainty", sort: 4, columnSpan: 2 })
export class CertaintyWidget implements ChartWidget {
  constructor(
    @Inject(PANEL_DATA_ADAPTER)
    private readonly data: DataAdapter,
  ) {}

  async chart(): Promise<Chart> {
    const groups = await this.data.groupBy({
      model: "Sighting",
      by: "certainty",
    });

    return Chart.make("How sure they were", "doughnut")
      .description("Every sighting on the list")
      .labels(groups.map((group) => String(group.key)))
      .series(
        "Sightings",
        groups.map((group) => group.total),
      );
  }
}
```

</template>
<template #install>

```sh
npm install @perchjs/core @perchjs/nest @perchjs/prisma
npm install -D @perchjs/prisma-generator @perchjs/cli

npx perch panel --write     # adds the panel to your application
npx prisma generate         # tells it about your models
```

</template>
</Landing>
