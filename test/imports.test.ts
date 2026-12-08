// The source imports only the Engine's types and its own files: the rule of `biome.json`, tried
// on files the tree never holds, in a temporary folder with a copy of the configuration.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const folder = mkdtempSync(join(tmpdir(), "game-criteria-imports-"));
// Out of the repository there is no ignore file to read.
const config = JSON.parse(readFileSync(join(root, "biome.json"), "utf8"));
writeFileSync(join(folder, "biome.json"), JSON.stringify({ ...config, vcs: { enabled: false } }));

afterAll(() => rmSync(folder, { recursive: true, force: true }));

function refused(path: string, from: string): boolean {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), `import type { A } from "${from}";\nexport type B = A;\n`);
  try {
    execFileSync(join(root, "node_modules/.bin/biome"), ["lint", path], {
      cwd: folder,
      stdio: "pipe",
    });
    return false;
  } catch (error) {
    const { stdout, stderr } = error as { stdout: Buffer; stderr: Buffer };
    return `${stdout}${stderr}`.includes("lint/style/noRestrictedImports");
  }
}

describe("the import rule", () => {
  it("keeps the source on the Engine's types and its own files", () => {
    const outside = ["../package.json", "react", "node:fs", "@deck-shelves/api", "@shelveslabs/ui"];
    expect(outside.filter((from) => !refused("src/sample.ts", from))).toEqual([]);
    const inside = ["@santojon/resolver", "./conditions"];
    expect(inside.filter((from) => refused("src/sample.ts", from))).toEqual([]);
  }, 30_000);

  it("leaves the tests alone", () => {
    expect(refused("test/sample.ts", "node:fs")).toBe(false);
  }, 30_000);
});
