/**
 * The store the guide writes out, run rather than only compiled.
 *
 * It is there to be copied, and what it writes is what a stranger sent. So the
 * text on the page is what is run here: against the contract every store keeps,
 * and against the two things a folder can be talked into.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname, "..");
const PAGE = join(ROOT, "docs/guide/fields/file-upload.md");
const TESTING = pathToFileURL(join(ROOT, "packages/testing/dist/index.js")).href;

function run(body: string): unknown {
  const code = [...readFileSync(PAGE, "utf8").matchAll(/^```ts\n(.*?)^```/gms)]
    .map((match) => match[1] ?? "")
    .find((block) => block.includes("class FolderDisk"));
  if (code === undefined) throw new Error("the page no longer writes a store");

  const dir = mkdtempSync(join(tmpdir(), "perch-guide-disk-"));
  const options = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
  };
  writeFileSync(
    join(dir, "disk.mjs"),
    ts.transpileModule(code, { compilerOptions: options }).outputText,
  );
  writeFileSync(
    join(dir, "run.mjs"),
    `import { existsSync, writeFileSync } from "node:fs";
import { checkStorageAdapter } from ${JSON.stringify(TESTING)};
import { FolderDisk } from "./disk.mjs";
const disk = new FolderDisk();
const file = (name, type) => ({ name, type, bytes: new Uint8Array([1]) });
console.log(JSON.stringify(await (async () => { ${body} })()));
`,
  );
  // Its folder is found from where the process runs, which is not this one.
  return JSON.parse(
    execFileSync("node", ["run.mjs"], { cwd: dir, encoding: "utf8" }),
  ) as unknown;
}

describe("the store on the FileUpload page", () => {
  it("keeps every promise the port makes", () => {
    expect(run("return await checkStorageAdapter(disk);")).toEqual([]);
  });

  it("takes an ending from the type, and from nowhere else", () => {
    expect(
      run(`const { key } = await disk.stage(file("photo.html", "image/png"));
           const other = await disk.stage(file("page.html", "text/html"));
           return [key.endsWith(".png"), /\\.[a-z]+$/.test(other.key)];`),
    ).toEqual([true, false]);
  });

  it("moves and removes nothing outside its folder", () => {
    expect(
      run(`writeFileSync("secret", "x");
           const refused = await disk.commit("../secret", "").then(() => false, () => true);
           const again = await disk.commit("staging/../../secret", "").then(() => false, () => true);
           await disk.remove(["../secret"]);
           return [refused, again, existsSync("secret")];`),
    ).toEqual([true, true, true]);
  });
});
