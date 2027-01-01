# Built from the repository root, because the demo is a workspace package and
# depends on the framework beside it rather than on a published version:
#
#     docker build -f examples/demo/Dockerfile -t perch-demo .
#
# The demo and what it depends on are built in that order, and the demo's own
# build generates the Prisma client: generating runs Perch's generator, which has
# to be built first. It wants a connection string as well, which Prisma reads
# before it decides it does not need one, so a placeholder is passed and the real
# one arrives at run time.
FROM node:22-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /repo

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.base.json ./
COPY packages ./packages
COPY examples/demo ./examples/demo
RUN pnpm install --frozen-lockfile

ENV DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder
RUN pnpm --filter "@perchjs/example-demo..." build

FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /repo/examples/demo
COPY --from=build /repo /repo
USER node

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# `db push` rather than a migration: the demo owns its database and its schema
# is whatever this image was built from. An application with data somebody
# cares about uses migrations instead.
#
# Prisma is called by its path, because pnpm would be downloaded again on every
# start, and the demo would be down whenever npm is. `exec` hands the process to
# node, so that it hears when it is asked to stop.
CMD ["sh", "-c", "node_modules/.bin/prisma db push --accept-data-loss && exec node dist/main.js"]
