/**
 * The bar taken literally: `perch resource User` produces a file that compiles
 * and passes the project's lint, with no editing.
 *
 * Asserting the strings it contains is not that. `resource.test.ts` does the
 * strings; this runs the real compiler and the real linter over the real
 * output, against the packages a user would have installed.
 *
 * It caught what the strings could not: `inferModel` names components core
 * exports no builder for, and the first draft imported them.
 *
 * And then the panel is started on it, because a file can compile and still be
 * refused: a field name is a string to the compiler, and a column to the boot.
 */
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import type { Type } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DataAdapter, Ir } from "@perchjs/core";
import { findModel } from "@perchjs/core";
import { generateResource } from "@perchjs/cli";
import { PanelModule } from "@perchjs/nest";

const run = promisify(execFile);
const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));

/** The twelve-model fixture, through the reader, as a user's schema would be. */
let ir: Ir;

beforeAll(async () => {
  const module_ =
    (await import("../packages/prisma-generator/src/__fixtures__/dmmf.js")) as {
      FIXTURE_DMMF: unknown;
    };
  const reader = (await import("../packages/prisma-generator/src/dmmf-reader.js")) as {
    readDmmf: (dmmf: unknown) => Ir;
  };
  ir = reader.readDmmf(module_.FIXTURE_DMMF);
}, 60_000);

function project(model: string): { dir: string; file: string } {
  const dir = mkdtempSync(join(tmpdir(), "perch-generated-"));
  const generated = generateResource(ir, model);
  const file = join(dir, generated.path);

  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, generated.contents, "utf8");
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2023",
        module: "NodeNext",
        moduleResolution: "NodeNext",
        strict: true,
        noUnusedLocals: true,
        noEmit: true,
        skipLibCheck: true,
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
        baseUrl: ".",
        paths: {
          "@perchjs/*": [join(ROOT, "packages", "*", "dist", "index.d.ts")],
        },
      },
      include: ["src/**/*.ts"],
    }),
    "utf8",
  );
  return { dir, file };
}

describe("every model of the fixture", () => {
  it.each(["User", "Post", "Comment", "Product", "Order", "PostTag"])(
    "generates a %s resource that compiles",
    async (model) => {
      const { dir } = project(model);

      // `noUnusedLocals` is the half that matters as much as compiling: an
      // import the file does not use fails this project's lint, and what is
      // generated has to pass it.
      await expect(
        run(join(ROOT, "node_modules", ".bin", "tsc"), ["--project", dir]),
      ).resolves.toBeDefined();
    },
    120_000,
  );
});

describe("a panel started on what it generated", () => {
  // Inside this package, so `@perchjs/*` resolves from where the file is.
  const parent = join(ROOT, "tooling", ".discover");
  let folder: string | undefined;

  afterAll(() => {
    if (folder !== undefined) rmSync(folder, { recursive: true, force: true });
  });

  /** One model's resource, built the way an application builds it. */
  async function load(model: string): Promise<Type> {
    mkdirSync(parent, { recursive: true });
    folder ??= mkdtempSync(join(parent, "generated-"));
    const { contents, className } = generateResource(ir, model);
    const { outputText } = ts.transpileModule(contents, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2023,
        module: ts.ModuleKind.ESNext,
        experimentalDecorators: true,
      },
    });
    const file = join(folder, `${model}.js`);
    writeFileSync(file, outputText, "utf8");
    const loaded = (await import(pathToFileURL(file).href)) as Record<string, Type>;
    const found = loaded[className];
    if (found === undefined) throw new Error(`${model} exports no ${className}`);
    return found;
  }

  it("boots with one for every model of the fixture", async () => {
    const resources = await Promise.all(ir.models.map((one) => load(one.name)));

    // The boot reads the schema and asks for no rows, so the schema is all
    // there is here.
    class SchemaOnly {
      ir = () => ir;
      meta = (model: string) => findModel(ir, model);
    }
    const booting = Test.createTestingModule({
      imports: [
        PanelModule.forRoot({
          path: "/admin",
          resources,
          dataAdapter: SchemaOnly as unknown as Type<DataAdapter>,
        }),
      ],
    }).compile();

    const app = (await booting).createNestApplication();
    try {
      await expect(app.init()).resolves.toBeDefined();
    } finally {
      await app.close();
    }
    expect(resources).toHaveLength(12);
  }, 60_000);

  it.each(["mutateFormDataBeforeCreate", "mutateFormDataBeforeSave"])(
    "refuses a password until %s hashes it",
    async (name) => {
      // Called rather than read, because the file is the only thing between
      // what was typed and a column holding it in clear.
      const User = await load("User");
      const hooks = new User() as Record<string, (data: unknown) => unknown>;

      expect(() => hooks[name]?.({ passwordHash: "typed" })).toThrow(
        /Hash User\.passwordHash in \w+ before it is written/,
      );
      // A save that touches no password has nothing to hash.
      expect(hooks[name]?.({ email: "a@b.c" })).toEqual({ email: "a@b.c" });
    },
    60_000,
  );
});

describe("what it refuses to invent", () => {
  it("comments a field whose component core does not build", async () => {
    // `User.preferences` is `Json`, so inference wants a CodeEditor, which is
    // not built yet. Until then a comment is a line to finish rather than a
    // build to fix.
    const { file } = project("User");
    const { readFileSync } = await import("node:fs");
    const contents = readFileSync(file, "utf8");

    expect(contents).toContain(
      "// preferences — wants CodeEditor, which is not built yet",
    );
    expect(contents).not.toContain("CodeEditor.make");
    expect(contents.slice(0, contents.indexOf("}"))).not.toContain("CodeEditor");
  });
});
