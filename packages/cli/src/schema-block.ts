/**
 * The Perch generator in a Prisma schema: where it writes, and adding it.
 *
 * The schema is where a reader already says where the representation goes, so
 * asking again with a flag was asking for the same answer twice, and the two
 * defaults disagreed: the generator's is beside the schema and the command's
 * was the root of the project.
 */
import { dirname, join, relative } from "node:path/posix";
import { normaliseRoot } from "./module-edit.js";

export interface SchemaFile {
  /** Relative to the project, with `/` separators. */
  readonly path: string;
  readonly text: string;
}

/** A block that starts its line, so one behind `//` is not one. */
const GENERATOR = /^[ \t]*generator\s+\w+\s*\{[^}]*\}/gm;

/** Where the generator writes with no `output`, from the schema's own folder. */
const BESIDE_THE_SCHEMA = "./perch";

/**
 * The folder the representation is written in, or nothing where no schema file
 * names the generator. From the file naming it, which is how Prisma reads it.
 */
export function irDirectory(files: readonly SchemaFile[]): string | undefined {
  for (const { path, text } of files) {
    for (const [block] of text.matchAll(GENERATOR)) {
      if (!/^\s*provider\s*=\s*"[^"]*perch-prisma-generator"/m.test(block)) continue;
      const output = /^\s*output\s*=\s*"([^"]+)"/m.exec(block)?.[1];
      const from = output ?? BESIDE_THE_SCHEMA;
      return from.startsWith("/") ? from : join(dirname(path), from);
    }
  }
  return undefined;
}

export interface SchemaEdit {
  readonly file: SchemaFile;
  /** What is added, to be shown before it is written. */
  readonly block: string;
  readonly contents: string;
  /** The folder it makes the generator write in. */
  readonly directory: string;
}

/**
 * The generator added to the file that holds the others, after the last of them.
 *
 * Its output is under the source root and never beside it. A module imported
 * from outside `src` moves the root of the build, and `dist/main.js` with it.
 */
export function addGenerator(
  files: readonly SchemaFile[],
  src: string,
): SchemaEdit | undefined {
  const file =
    files.find(({ text }) => [...text.matchAll(GENERATOR)].length > 0) ?? files[0];
  if (file === undefined) return undefined;

  const directory = join(normaliseRoot(src), "admin/.generated");
  const block = `generator perch {
  provider = "perch-prisma-generator"
  output   = "${relative(dirname(file.path), directory)}"
}`;

  const last = [...file.text.matchAll(GENERATOR)].at(-1);
  const at = last === undefined ? 0 : last.index + last[0].length;
  const contents =
    last === undefined
      ? `${block}\n\n${file.text}`
      : `${file.text.slice(0, at)}\n\n${block}${file.text.slice(at)}`;

  return { file, block, contents, directory };
}

/** The first model of the schema, for a command somebody can run as it is. */
export function firstModel(files: readonly SchemaFile[]): string | undefined {
  for (const { text } of files) {
    const name = /^[ \t]*model\s+(\w+)/m.exec(text)?.[1];
    if (name !== undefined) return name;
  }
  return undefined;
}
