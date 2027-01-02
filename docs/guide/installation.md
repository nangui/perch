---
title: Installation
---

# Installation

Perch goes into an application you already have. It authenticates nobody, owns no
database connection and replaces none of your routing. It mounts under a path you
choose and reads the Prisma schema you already wrote.

## What you need

- Node 22.12 or later
- A NestJS application on Express, 11.2.6 or later, or 12
- Prisma 7 with a PostgreSQL datasource

Those are the versions this release supports, and the `DataAdapter` port exists so that
others become possible later. Nothing in the framework reaches past it.

## Install

```sh
pnpm add @perchjs/core @perchjs/nest @perchjs/prisma
pnpm add -D @perchjs/prisma-generator @perchjs/cli
```

Three at runtime, and `@perchjs/core` is there because your own resources import
from it: a package you import is a package you declare. `@perchjs/ui` is not in
the list: the panel serves it, `@perchjs/nest` depends on it, and nothing you
write ever imports it.

**An application that already runs Prisma 7** has everything else, and goes on to
[wiring the panel](#wire-the-panel). One that does not needs it by its version, because
Prisma 8 has no generators and npm brings it to whoever does not say:

```sh
pnpm add @prisma/client@7 @prisma/adapter-pg@7 dotenv
pnpm add -D prisma@7
npx prisma init --datasource-provider postgresql
```

Write your models, and have the client generated under `src`. Outside it, the build moves
`dist/main.js` or refuses:

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}
```

`prisma init` also leaves a configuration file at the root, and **an application made with
NestJS 11 compiles it** along with yours. The entry point moves to `dist/src/main.js`, and
`npm run start:prod` fails on `Cannot find module dist/main`. Tell the build where your
code is, in `tsconfig.build.json`:

```json
{
  "extends": "./tsconfig.json",
  "include": ["src"],
  "exclude": ["node_modules", "test", "dist", "**/*spec.ts"]
}
```

NestJS 12 writes that line for you.

Then give the application its client, as `src/prisma.service.ts`:

```ts no-check
import "dotenv/config";
import { Injectable } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

@Injectable()
export class PrismaService extends PrismaClient {
  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: process.env["DATABASE_URL"] }),
    });
  }
}
```

And the module that exports it, listed in the `imports` of your `AppModule`:

```ts
import { Module } from "@nestjs/common";

@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
```

## Wire the panel

```sh
npx perch panel
```

It shows what it would change and changes nothing. Read it, then let it:

```sh
npx perch panel --write
npx prisma generate
npx perch resource Person
```

The first adds the Perch generator to `schema.prisma`, writes the module and its adapter
under `src/admin`, and registers the module. The second writes what the panel knows of
your models. The third reads one of them and writes a resource whose form and table match
its columns: a file that compiles, passes your lint and runs without editing. A model with
a password is the exception: the file refuses to save one until you write the hash, in the
two hooks it leaves for it. Where your project has Prettier, the files follow its settings.

Create your tables if they are not there yet, with `npx prisma migrate dev`, and start the
application. The panel is at `/admin`, after your global prefix where you set one. Opening
it sends you to the first table your menu offers, which is built for whoever is asking:
two readers with different policies land in two places, and a reader who may reach nothing
gets a 404 rather than an empty panel.

Something missing? `npx perch doctor` names it.

## What it wrote

Three things, and you can write them by hand instead.

**A generator**, because Perch does not read your database at runtime to find out what a
model looks like. It reads what the generator wrote while `prisma generate` ran: the
columns, their types, the relations, the unique constraints. A panel starting up knows the
shape of everything before it serves anything.

```prisma
generator perch {
  provider = "perch-prisma-generator"
  output   = "../src/admin/.generated"
}
```

**An adapter**, a class the container builds. `IR` is the export of the file the generator
wrote, `import { IR } from "./.generated/ir.js"`:

```ts
import { Injectable } from "@nestjs/common";
import { PrismaDataAdapter } from "@perchjs/prisma";

@Injectable()
export class AppDataAdapter extends PrismaDataAdapter {
  constructor(prisma: PrismaService) {
    super({ client: prisma, ir: IR });
  }
}
```

It takes your client, not one of its own: the panel never opens a connection, never
owns a pool and never sees your credentials.

**A module**:

```ts
import { Module } from "@nestjs/common";
import { PanelModule } from "@perchjs/nest";

@Module({
  imports: [
    PanelModule.forRoot({
      path: "/admin",
      resources: [PersonResource],
      dataAdapter: AppDataAdapter,
      // The adapter is built in here, so what it injects has to be visible here.
      imports: [PrismaModule],
    }),
  ],
})
export class AdminModule {}
```

Every route under it, the pages and the assets and the four protocol routes, is
registered by the module. You write none of them.

## Putting it behind your own auth

Perch provides no login page, and that is deliberate: Laravel has one canonical auth
system and Node has a dozen. Providing ours would conflict with the one you already have
in every application that has one.

Instead, the guards you pass apply to every panel route, and the principal they leave
behind reaches every resolver and every policy:

```ts
import { Module } from "@nestjs/common";
import { PanelModule } from "@perchjs/nest";
import { PrismaDataAdapter } from "@perchjs/prisma";

@Module({
  imports: [
    PanelModule.forRoot({
      path: "/admin",
      resources: [PersonResource],
      dataAdapter: AppDataAdapter,
      // Yours. Whatever they leave on the request is what a policy is asked about.
      guards: [JwtAuthGuard],
    }),
  ],
})
export class AppModule {}
```
