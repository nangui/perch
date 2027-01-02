---
"@perchjs/cli": patch
"@perchjs/prisma-generator": patch
---

`perch panel` and `perch resource` write in the style of the project, with the Prettier it already has. A new NestJS application uses single quotes, and its lint reported every generated file. A file of yours that was not formatted keeps its lines as they are. The generated `ir.ts` is excused from linting, so it changes by one line at the next `prisma generate`.
