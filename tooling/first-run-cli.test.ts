/**
 * The first five minutes, run as the guide tells them.
 *
 * Followed on an empty application they failed three ways, none of which any
 * test here could see: the commands looked for the representation where no
 * documented setup puts it, the schema had to be edited by hand first, and the
 * address printed at the end was not the one the panel answered at.
 */
import { execFile } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { format } from "prettier";
import { describe, expect, it } from "vitest";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const BINARY = join(ROOT, "packages", "cli", "dist", "index.js");

const CLIENT = `generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}
`;
const REST = `
datasource db {
  provider = "postgresql"
}

model Author {
  id   Int    @id @default(autoincrement())
  name String
}
`;
const perch = (output?: string): string => `
generator perch {
  provider = "perch-prisma-generator"
${output === undefined ? "" : `  output   = "${output}"\n`}}
`;

const IR = JSON.stringify({
  models: [
    {
      name: "Author",
      dbName: "Author",
      primaryKey: column("id", { type: "Int", isId: true, isReadOnly: true }),
      fields: [
        column("id", { type: "Int", isId: true, isReadOnly: true }),
        column("name"),
      ],
      relations: [],
      uniqueConstraints: [],
      hasSoftDelete: false,
      labelField: "name",
    },
  ],
});

function column(name: string, over: object = {}): object {
  return {
    name,
    kind: "scalar",
    type: "String",
    isRequired: true,
    isList: false,
    isId: false,
    isUnique: false,
    isReadOnly: false,
    hasDefault: false,
    isLongText: false,
    ...over,
  };
}

interface Run {
  readonly code: number;
  readonly out: string;
}

function cli(cwd: string, ...args: readonly string[]): Promise<Run> {
  return new Promise((done) => {
    execFile("node", [BINARY, ...args], { cwd }, (error, stdout, stderr) => {
      done({
        code: (error as { code?: number } | null)?.code ?? 0,
        out: `${stdout}${stderr}`,
      });
    });
  });
}

function put(dir: string, path: string, text: string): void {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), text, "utf8");
}

const read = (dir: string, path: string): string =>
  readFileSync(join(dir, path), "utf8");

function application(schema: string, prisma = "7.10.1"): string {
  const dir = mkdtempSync(join(tmpdir(), "perch-first-"));
  put(dir, "package.json", JSON.stringify({ devDependencies: { prisma: "*" } }));
  put(dir, "node_modules/prisma/package.json", JSON.stringify({ version: prisma }));
  put(dir, "prisma/schema.prisma", schema);
  put(
    dir,
    "src/app.module.ts",
    'import { Module } from "@nestjs/common";\n\n@Module({ imports: [] })\nexport class AppModule {}\n',
  );
  return dir;
}

/** The same application, formatted the way a new Nest one is. */
function styled(root: string): string {
  const dir = application(CLIENT + REST);
  put(
    dir,
    "package.json",
    JSON.stringify({ devDependencies: { prisma: "*", prettier: "*" } }),
  );
  put(dir, ".prettierrc", JSON.stringify({ singleQuote: true, trailingComma: "all" }));
  put(dir, "src/app.module.ts", root);
  symlinkSync(
    realpathSync(join(ROOT, "node_modules", "prettier")),
    join(dir, "node_modules", "prettier"),
  );
  return dir;
}

describe("an application with a style of its own", () => {
  const TIDY =
    "import { Module } from '@nestjs/common';\n\n@Module({ imports: [] })\nexport class AppModule {}\n";

  it("gets files written in it, the edited ones included", async () => {
    const dir = styled(TIDY);

    expect((await cli(dir, "panel", "--write")).code).toBe(0);
    put(dir, "src/admin/.generated/ir.json", IR);
    expect((await cli(dir, "resource", "Author")).code).toBe(0);

    const written = [
      "src/app.module.ts",
      "src/admin/admin.module.ts",
      "src/admin/panel-data.ts",
      "src/admin/resources/author.resource.ts",
    ];
    for (const path of written) {
      const text = read(dir, path);
      expect(
        await format(text, {
          singleQuote: true,
          trailingComma: "all",
          filepath: path,
        }),
        path,
      ).toBe(text);
    }
    expect(read(dir, "src/app.module.ts")).toContain("imports: [AdminModule]");
  });

  it("shows what it would write, in that style too", async () => {
    const { out } = await cli(styled(TIDY), "panel");

    expect(out).toContain("import { PanelModule } from '@perchjs/nest';");
  });

  it("keeps one line changed in a file nobody formats", async () => {
    const untidy = TIDY.replace("{ imports: [] }", "{   imports: []   }");
    const dir = styled(untidy);

    await cli(dir, "panel", "--write");

    expect(read(dir, "src/app.module.ts")).toContain("{   imports: [AdminModule]   }");
  });
});

describe("wiring a panel into an application that has never seen one", () => {
  it("adds the generator to the schema, writing where the panel will read", async () => {
    const dir = application(CLIENT + REST);

    const { code, out } = await cli(dir, "panel", "--write");

    expect(code, out).toBe(0);
    const schema = read(dir, "prisma/schema.prisma");
    expect(schema).toContain('provider = "perch-prisma-generator"');
    // Beside the schema's folder, so from there; and under `src`, or the build
    // moves `dist/main.js` to make room for it.
    expect(schema).toContain('output   = "../src/admin/.generated"');
    expect(schema).toContain("model Author {");
    expect(read(dir, "src/admin/panel-data.ts")).toContain('from "./.generated/ir.js"');
  });

  it("shows that edit first, and makes none of them", async () => {
    const dir = application(CLIENT + REST);

    const { code, out } = await cli(dir, "panel");

    expect(code).toBe(0);
    expect(out).toContain("prisma/schema.prisma");
    expect(out).toContain('output   = "../src/admin/.generated"');
    expect(out).toContain("--write");
    expect(read(dir, "prisma/schema.prisma")).toBe(CLIENT + REST);
    expect(existsSync(join(dir, "src/admin"))).toBe(false);
  });

  it("says what to run next, in the order it has to be run", async () => {
    const { out } = await cli(application(CLIENT + REST), "panel", "--write");

    expect(out).toMatch(/prisma generate[\s\S]*perch resource Author/);
  });

  it("leaves a schema that already names the generator as it is", async () => {
    const schema = CLIENT + perch("../src/panel/.generated") + REST;
    const dir = application(schema);

    await cli(dir, "panel", "--write");

    expect(read(dir, "prisma/schema.prisma")).toBe(schema);
    expect(read(dir, "src/admin/panel-data.ts")).toContain(
      'from "../panel/.generated/ir.js"',
    );
  });

  it("adds it once to a schema kept in several files", async () => {
    const dir = application("");
    renameSync(join(dir, "prisma/schema.prisma"), join(dir, "prisma/unused.txt"));
    put(dir, "prisma/schema/author.prisma", "model Author {\n  id Int @id\n}\n");
    put(dir, "prisma/schema/main.prisma", CLIENT);

    const { code, out } = await cli(dir, "panel", "--write");

    expect(code, out).toBe(0);
    expect(read(dir, "prisma/schema/main.prisma")).toContain(
      'output   = "../../src/admin/.generated"',
    );
    expect(read(dir, "prisma/schema/author.prisma")).not.toContain("perch");
  });

  it("stops on a Prisma it cannot read, before writing anything", async () => {
    // Installing `prisma` with no version brings 8, which has no generators.
    const dir = application(CLIENT + REST, "8.0.2");

    const { code, out } = await cli(dir, "panel", "--write");

    expect(code).toBe(1);
    expect(out).toContain("Prisma 8.0.2");
    expect(out).toContain("prisma@7");
    expect(existsSync(join(dir, "src/admin"))).toBe(false);
  });

  it("stops where there is no schema to add it to", async () => {
    const dir = application("");
    renameSync(join(dir, "prisma/schema.prisma"), join(dir, "prisma/unused.txt"));

    const { code, out } = await cli(dir, "panel", "--write");

    expect(code).toBe(1);
    expect(out).toContain("--schema");
    expect(existsSync(join(dir, "src/admin"))).toBe(false);
  });
});

describe("where the panel is said to answer", () => {
  it("counts the prefix the application puts before every route", async () => {
    const dir = application(CLIENT + REST);
    put(dir, "src/main.ts", "app.setGlobalPrefix('api');\n");

    const { out } = await cli(dir, "panel", "--write");

    expect(out).toContain("your panel is at /api/admin");
  });
});

describe("finding what the generator wrote", () => {
  it.each([
    ["where its output says", perch("../src/panel/.generated"), "src/panel/.generated"],
    ["beside the schema, where it says nothing", perch(), "prisma/perch"],
    ["at the root, where it was looked for before", perch(), "perch"],
  ])("%s", async (_, block, at) => {
    const dir = application(CLIENT + block + REST);
    put(dir, `${at}/ir.json`, IR);

    const { code, out } = await cli(dir, "resource", "Author");

    expect(code, out).toBe(0);
    expect(existsSync(join(dir, "src/admin/resources/author.resource.ts"))).toBe(true);
    expect((await cli(dir, "doctor")).out).not.toContain("No generated IR");
  });

  it("takes --ir over what the schema says", async () => {
    const dir = application(CLIENT + perch("../src/panel/.generated") + REST);
    put(dir, "elsewhere/ir.json", IR);

    const { code } = await cli(dir, "resource", "Author", "--ir", "elsewhere/ir.json");

    expect(code).toBe(0);
  });

  it("does not read a generator that is commented out", async () => {
    const off = perch("../src/off").replaceAll(/^(?=.)/gm, "// ");
    const dir = application(CLIENT + off + REST);

    await cli(dir, "panel", "--write");

    expect(read(dir, "prisma/schema.prisma")).toContain("../src/admin/.generated");
  });

  it("says which of the two steps is missing", async () => {
    const without = await cli(application(CLIENT + REST), "resource", "Author");
    expect(without.code).toBe(1);
    expect(without.out).toContain("perch panel");

    const waiting = await cli(
      application(CLIENT + perch() + REST),
      "resource",
      "Author",
    );
    expect(waiting.code).toBe(1);
    expect(waiting.out).toContain("prisma generate");
    expect(waiting.out).not.toContain("perch panel");
  });
});
