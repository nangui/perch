/**
 * What this command writes, in the style the project already has.
 *
 * A new Nest application lints with Prettier and single quotes, and a generated
 * file with double ones is a page of errors about code nobody typed. Nothing is
 * installed for this: the formatter is the project's own or there is none, and
 * then the file is written as it is.
 */
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";

/** The three calls made of it. Two are synchronous before version 3. */
interface Prettier {
  resolveConfig(
    path: string,
    options: { editorconfig: boolean },
  ): Promise<object | null> | object | null;
  format(text: string, options: object): Promise<string> | string;
}

export interface Formatter {
  /** A file nobody has edited yet. */
  readonly written: (path: string, text: string) => Promise<string>;
  /**
   * A file somebody has: formatted again only where it was formatted before.
   * Otherwise one added line would come with every other line rewritten.
   */
  readonly edited: (path: string, before: string, after: string) => Promise<string>;
}

export async function projectFormatter(): Promise<Formatter> {
  const prettier = await installed();

  const format = async (path: string, text: string): Promise<string> => {
    if (prettier === undefined) return text;
    const filepath = resolve(path);
    try {
      const config = await prettier.resolveConfig(filepath, { editorconfig: true });
      return await prettier.format(text, { ...config, filepath });
    } catch {
      // A configuration naming a plugin that is not there, most often. The file
      // is right without it and the project's own lint will say the rest.
      return text;
    }
  };

  return {
    written: format,
    edited: async (path, before, after) =>
      (await format(path, before)) === before ? await format(path, after) : after,
  };
}

/** Only where the project asks for it: a copy some dependency brought is not it. */
async function installed(): Promise<Prettier | undefined> {
  try {
    const manifest = resolve("./package.json");
    const { dependencies, devDependencies } = JSON.parse(
      await readFile(manifest, "utf8"),
    ) as Record<"dependencies" | "devDependencies", object | undefined>;
    if (!("prettier" in { ...dependencies, ...devDependencies })) return undefined;
    return createRequire(manifest)("prettier") as Prettier;
  } catch {
    return undefined;
  }
}
