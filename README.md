<img src="docs/guide/public/mark.svg" alt="" width="88">

# Perch

> The lookout over your Nest app.
> Declare it in TypeScript. Watch it appear.

[![npm](https://img.shields.io/npm/v/@perchjs/nest?label=npm)](https://www.npmjs.com/package/@perchjs/nest)
[![CI](https://github.com/nangui/perch/actions/workflows/ci.yml/badge.svg)](https://github.com/nangui/perch/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**An admin panel for NestJS.** Describe a Prisma model in TypeScript and get its tables,
forms, search and dashboard. You never write any front end. If you know Laravel Filament,
this is that idea for Node.

**[Read the documentation](https://nangui.github.io/perch/)**

<a href="https://nangui.github.io/perch/#video">
  <img alt="Watch the video: from an existing NestJS project to an admin panel, in a minute" src="docs/images/video.webp">
</a>

## What you write

```ts
import {
  BadgeColumn,
  DeleteAction,
  EditAction,
  ImageColumn,
  Schema,
  Select,
  SelectFilter,
  Table,
  TextColumn,
  TextInput,
} from "@perchjs/core";
import { PanelResource } from "@perchjs/nest";

const STATUS = {
  least: "Least concern",
  near: "Near threatened",
  vulnerable: "Vulnerable",
  endangered: "Endangered",
};

@PanelResource({ model: "Species", pluralLabel: "Species", icon: "tag" })
export class SpeciesResource implements PanelResource {
  form(): Schema {
    return Schema.make([
      TextInput.make("commonName").required(),
      TextInput.make("latinName").required(),
      TextInput.make("family").required(),
      Select.make("status").options(STATUS).default("least").required(),
      TextInput.make("photoUrl").label("Photo").url(),
    ]);
  }

  table(): Table {
    return Table.make()
      .columns([
        ImageColumn.make("photoUrl").label("").circular(),
        TextColumn.make("commonName").searchable().sortable(),
        TextColumn.make("latinName").searchable(),
        TextColumn.make("family").sortable(),
        BadgeColumn.make("status").color((value) =>
          value === "endangered"
            ? "danger"
            : value === "vulnerable"
              ? "warning"
              : value === "near"
                ? "neutral"
                : "success",
        ),
      ])
      .filters([SelectFilter.make("status").options(STATUS)])
      .actions([EditAction.make(), DeleteAction.make()])
      .defaultSort("commonName");
  }
}
```

## What you get

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/table-dark.webp">
  <img alt="The table of species: a picture, the names, the family and a coloured status, under a search box and a filter button" src="docs/images/table.webp">
</picture>

That is the bird records panel in [`examples/demo`](examples/demo), whose
[own version of this file](examples/demo/src/species.resource.ts) says a little more, the
two buttons at the top included.

A filter that searches another table, and a form, from the same panel:

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/filters-dark.webp">
        <img alt="The list of sightings with its filters open: a search box under Species, and the species whose name matches what was typed" src="docs/images/filters.webp">
      </picture>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/form-dark.webp">
        <img alt="The form that edits a sighting: its species, observer and site, and a calendar open over the date it was seen" src="docs/images/form.webp">
      </picture>
    </td>
  </tr>
</table>

And a dashboard, whose figures come from your own queries:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dashboard-dark.webp">
  <img alt="A Perch dashboard: four figures, a curve of sightings by month and a ring of how certain they were" src="docs/images/dashboard.webp">
</picture>

## Start

In a NestJS application that already runs Prisma 7 on PostgreSQL:

```sh
npm install @perchjs/core @perchjs/nest @perchjs/prisma
npm install -D @perchjs/prisma-generator @perchjs/cli

npx perch panel --write     # adds the panel to your application
npx prisma generate         # tells it about your models
npx perch resource Person   # writes the form and the table of one of them
```

Start the application and open `/admin`. The files are yours: they are ordinary
TypeScript, under `src/admin`, and nothing regenerates them behind you.

**Put it behind your guards before you deploy it.** Perch has no login page. It runs
[the guards you already have](docs/guide/auth-recipes.md), and without any, whoever finds
the address is in.

Starting without Prisma, or stuck? The [installation guide](docs/guide/installation.md)
goes from an empty project to a panel, and `npx perch doctor` names what is missing.

**You need** Node 22.12, NestJS 11.2.6 or later on Express, Prisma 7 and PostgreSQL. Prisma
8 is not supported yet, and `npm install prisma` brings it unless you ask for `prisma@7`.

## What is in it

It draws eighteen field types, eleven table columns, and what goes around them:

- **[Forms](docs/guide/forms.md)** with sections, tabs, repeaters, uploads and fields that
  appear when another is answered.
- **[Tables](docs/guide/tables.md)** with search, filters, sorting, editing in place,
  groups, totals and actions on many rows.
- **[Dashboards](docs/guide/widgets.md)** with figures and charts.
- **[Search](docs/guide/resources.md)** across every resource, on ⌘K.
- **[Permissions](docs/guide/users.md)** from your own guards and policies.
- **[Plugins](docs/guide/plugins.md)** that add a field, or extend a form they do not own.
- **[Styling](docs/guide/styling.md)** through stable class names, light and dark.

## Why the server decides

When a field decides whether another is shown, or what it offers, that is worked out on
the server, where you wrote the rule. The browser draws the answer. So a field somebody may
not see cannot be saved by hand, a hidden button is not the only thing guarding a delete,
and there is no second copy of your rules to keep in step.

It costs a round trip. The build fails when the slowest one in twenty takes more than 150 ms
in our tests.

## Where it stands

Usable, and before its first major version: a minor release may break something, and the
[upgrade guide](docs/guide/upgrade.md) says what to change each time. Seven packages,
released together under one number. What shipped is in the [changelog](CHANGELOG.md).

PostgreSQL, Prisma and Express are the only ones supported today.

## Go further

- **[The guide](https://nangui.github.io/perch/introduction)**, one page a subject.
- **[The examples](examples/README.md)**. `examples/basic` runs without a database.
- **[Why it is like this](docs/adr/README.md)**: 51 records in [`docs/adr/`](docs/adr/README.md),
  each with the rule that would reopen it.
- **[Contributing](CONTRIBUTING.md)**, under the [Contributor Covenant](CODE_OF_CONDUCT.md).

[MIT](LICENSE). Use of the name and logo is governed by [`TRADEMARK.md`](TRADEMARK.md).
