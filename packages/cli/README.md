# @perchjs/cli

Code generation: wires a panel into an application, and writes a resource from a Prisma
model.

Part of [Perch](https://github.com/nangui/perch) — an admin panel for NestJS that you declare
in TypeScript and never write a front end for. The seven `@perchjs/*` packages share one version
number and are released together.

```sh
npx perch panel            # shows what it would change
npx perch panel --write    # changes it, schema.prisma included
npx prisma generate
npx perch resource Person
```

## Documentation

The decisions behind this package, and the reasoning for each, are in the repository:
`docs/` for the architecture and the product, `docs/adr/` for the structural choices.

## Licence

MIT
