# Contributing to Perch

Thanks for your interest in the project. This document says how to contribute usefully, and
above all what is not up for discussion.

Perch is built and published, and it is not 1.0 yet: a minor version can still break something,
and [the upgrade guide](docs/guide/upgrade.md) says what.

## What helps most

- **Try it on a real project** and report what stopped you. A schema `perch resource` reads badly,
  or a step of [the installation page](docs/guide/installation.md) that does not work as written, is
  worth more than an idea.
- **Report a bug** with the Prisma model, the resource, what you expected and what happened. The
  versions of Perch, NestJS and Prisma go with it.
- **Fix one**, with a test that fails before the fix.
- **Point out a contradiction** between a document and what the code does.

For a new feature, open an issue before writing it. The scope is written down, and an afternoon
spent on something out of scope is an afternoon lost.

## Before opening an issue or a pull request

1. Read the [structural decisions](docs/adr/) — fifty-three records, three of them closed, and the index says which.
2. Read the document concerned. [`docs/README.md`](docs/README.md) gives the reading order.
3. Check that what you are proposing is not listed as **out of scope** in the relevant PRD. Out
   of scope is as binding as in scope: it is what stops the drift toward a CMS.

## Getting a working tree

You need Node 22 or later and pnpm 10 or later.

```bash
pnpm install
pnpm build
```

Build first: the packages read each other through what they publish, so nothing else works on a
tree that was never built.

Then run what CI runs:

```bash
pnpm format:check
pnpm typecheck
pnpm lint
pnpm boundaries
pnpm test
pnpm package:check
```

Read the exit code rather than the last line printed. `pnpm typecheck` runs two checks, and the
first can report success while the second fails.

The tests need no database. The ones that query PostgreSQL skip without a `DATABASE_URL`, and CI
runs them for you. To run them yourself, on an empty database:

```bash
export DATABASE_URL="postgresql://user:password@localhost:5432/perch_test"
cd tooling
./node_modules/.bin/prisma generate
node prepare-database.ts
cd ..
pnpm test
```

To see a change on a screen, start one of [the examples](examples/README.md). `basic` needs no
database.

## Opening a pull request

- **A test comes with the change**, and you have seen it fail without it.
- **A change somebody using Perch would notice has a changeset.** `pnpm changeset` writes it, and
  [`.changeset/README.md`](.changeset/README.md) says which bump to pick.
- **`@perchjs/core` imports nothing**: not NestJS, not Prisma, not React. `pnpm boundaries` checks it.
- **A new dependency is explained** in the pull request: what it is for, and why not without it.

## Closed decisions

Every ADR carries a **reopening rule**: the condition — and the only one — that would reopen the
debate. If it is not met, the matter is closed. A personal preference is not a reopening rule.

**The project name is a closed decision.** It is recorded in [ADR 0004](docs/adr/0004-naming.md),
with the full reasoning and the post-mortem of the rejected candidate. **It is not re-argued in
issues or pull requests.** Renaming proposals are closed without debate, with a link to that ADR.

An ADR is never edited. A decision that changes produces a **new** ADR superseding the old one.

Use of the name and logo is governed by [`TRADEMARK.md`](TRADEMARK.md).

## Languages

**English, everywhere** — documentation, code, comments, symbol names, commit messages.

Documentation may be drafted in any language. What ships in the repository is English, because
the repository is the publication: an ADR answers "why is it like this", and that answer is
useless to a contributor who cannot read it.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/), in English, imperative, no trailing
full stop.

```
<type>(<scope>): <description>
```

Types: `feat` `fix` `docs` `chore` `refactor` `test` `build` `ci` `style` `revert`
Scopes: `core` `prisma` `prisma-generator` `nest` `ui` `cli` `testing` `docs` `repo`

- The subject line is **72 characters maximum**.
- **One commit = one logical change.** No catch-all commits.
- A body when the *why* is not obvious. It explains the why, not the how.

```
feat(core): resolve dependent select options on the server
docs(adr): record the state protocol decision
```

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md). By taking part, you agree to
uphold it.

## License

By contributing, you agree that your contribution is published under the project's
[MIT license](LICENSE).
