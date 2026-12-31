---
"@perchjs/cli": minor
---

The commands work on an application that has never seen Perch. `perch panel` adds the generator to `schema.prisma`, says what to run next and counts your global prefix in the address it prints. Every command reads where the generator writes from the schema, so `--ir` is no longer needed. On a Prisma that is not 7, `perch panel` stops and says which version to install.
