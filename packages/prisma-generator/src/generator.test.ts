/**
 * What the generator tells Prisma about itself, asked the way Prisma asks.
 *
 * The binary is spawned and spoken to over its own protocol. It is read from
 * `dist` because that is what Prisma runs, and because the number it gives is
 * looked up from where the built file stands.
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

async function manifest(): Promise<Record<string, unknown>> {
  const child = spawn(process.execPath, [at("../dist/generator.js")]);
  try {
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getManifest", params: {} })}\n`,
    );
    // The protocol answers on stderr: stdout is the generator's to print on.
    for await (const line of createInterface({ input: child.stderr })) {
      const answer = JSON.parse(line) as {
        result?: { manifest: Record<string, unknown> };
      };
      if (answer.result !== undefined) return answer.result.manifest;
      throw new Error(line);
    }
    throw new Error("The generator said nothing.");
  } finally {
    child.kill();
  }
}

it("gives the release it came in, which `prisma generate` prints", async () => {
  const { version } = JSON.parse(readFileSync(at("../package.json"), "utf8")) as {
    version: string;
  };

  expect(version).not.toBe("0.0.0");
  expect(await manifest()).toMatchObject({ prettyName: "Perch IR", version });
});
