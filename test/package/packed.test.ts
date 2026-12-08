// The packed package, installed in an empty folder beside the Engine alone, as a consumer gets it.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..", "..");
const folder = mkdtempSync(join(tmpdir(), "game-criteria-packed-"));
const installed = join(folder, "node_modules", "@shelveslabs", "game-criteria");

const VALUES = [
  "FIELDS",
  "FILTERS",
  "OPTIONS",
  "PLAY_MODE_CATEGORIES",
  "SORTS",
  "STATUS_GROUPS",
  "VERSION",
  "addedTime",
  "deviceRating",
  "discountOf",
  "friendOwners",
  "friendsOwning",
  "friendsPlayedRecently",
  "friendsPlayingNow",
  "friendsTrend",
  "groupsOf",
  "installedOf",
  "isShortcut",
  "kindOf",
  "knownTime",
  "playModesOf",
  "ratingOf",
  "sizeInMiB",
  "statusGroupsOf",
];
const TYPES = [
  "Family",
  "StoredOption",
  "FriendsActivity",
  "GameField",
  "OptionUnit",
  "StoreCategories",
  "Use",
];
const CONTRACT_TYPES = [
  "ContractFilterCase",
  "ContractFixture",
  "ContractGame",
  "ContractSortCase",
];

// Each case of the fixture through the Engine, with nothing but the two installed packages.
const RUN = `
import { resolve } from "@santojon/resolver";
import { FIELDS, FILTERS, SORTS } from "@shelveslabs/game-criteria";
import { CONTRACT } from "@shelveslabs/game-criteria/contract";

const cell = (value) => (value === undefined ? { state: "unknown" } : { state: "known", value });
const snapshot = {
  items: CONTRACT.games.map((g) => g.id),
  fields: Object.fromEntries(FIELDS.map((f) => [f.id, f.type])),
  cells: new Map(FIELDS.map((f) => [f.id, new Map(CONTRACT.games.map((g) => [g.id, cell(g.values[f.id])]))])),
};
const definitions = { filters: FILTERS, sorts: SORTS };
const run = (more) =>
  resolve({ source: { kind: "filter" }, limit: 10000, viewId: "contract", seed: 1, clock: CONTRACT.clock, definitions, ...more }, snapshot).ids;
const same = (ids, c) => JSON.stringify(ids) === JSON.stringify(c.ids);
const wrong = [
  ...CONTRACT.filters.filter((c) => !same(run({ source: { kind: "filter", condition: c.condition } }), c)),
  ...CONTRACT.sorts.filter((c) => !same(run({ sort: c.sort }), c)),
];
console.log(JSON.stringify({ cases: CONTRACT.filters.length + CONTRACT.sorts.length, wrong: wrong.map((c) => c.name) }));
`;

const CONSUMER = `
import { resolve } from "@santojon/resolver";
import { FIELDS, FILTERS, type StoredOption, type GameField, OPTIONS, SORTS, VERSION } from "@shelveslabs/game-criteria";
import { CONTRACT, type ContractFixture } from "@shelveslabs/game-criteria/contract";

const fields: readonly GameField[] = FIELDS;
const options: readonly StoredOption[] = OPTIONS.installed ?? [];
const fixture: ContractFixture = CONTRACT;
export const used = [fields, options, fixture, { filters: FILTERS, sorts: SORTS }, VERSION, resolve];
`;

const node = (args: string[]) =>
  execFileSync("node", args, { cwd: folder, encoding: "utf8", stdio: "pipe" });

function exportedNames(declarations: string): string[] {
  const program = ts.createProgram([declarations], { noEmit: true });
  const file = program.getSourceFile(declarations);
  const module = file && program.getTypeChecker().getSymbolAtLocation(file);
  if (!module) throw new Error(`no module in ${declarations}`);
  return program
    .getTypeChecker()
    .getExportsOfModule(module)
    .map((symbol) => symbol.name)
    .sort();
}

function typeErrors(files: string[]): string[] {
  const program = ts.createProgram(files, {
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    lib: ["lib.es2022.d.ts"],
    types: [],
    strict: true,
    noEmit: true,
  });
  return ts
    .getPreEmitDiagnostics(program)
    .map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
}

let packed: string[] = [];

beforeAll(() => {
  const out = execFileSync(
    "npm",
    ["pack", "--json", "--ignore-scripts", "--pack-destination", folder],
    { cwd: root, encoding: "utf8" },
  );
  const [tarball] = JSON.parse(out) as { filename: string; files: { path: string }[] }[];
  if (!tarball) throw new Error("npm pack gave nothing");
  packed = tarball.files.map((f) => f.path).sort();
  mkdirSync(installed, { recursive: true });
  execFileSync("tar", [
    "-xzf",
    join(folder, tarball.filename),
    "-C",
    installed,
    "--strip-components=1",
  ]);
  mkdirSync(join(folder, "node_modules", "@santojon"), { recursive: true });
  const engine = realpathSync(join(root, "node_modules", "@santojon", "resolver"));
  symlinkSync(engine, join(folder, "node_modules", "@santojon", "resolver"));
  writeFileSync(join(folder, "package.json"), '{ "type": "module" }\n');
}, 60_000);

afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe("the packed package", () => {
  it("holds the builds, the readme, the license and the provenance, and no source or test", () => {
    const dist = ["contract", "index"].flatMap((e) =>
      ["cjs", "d.cts", "d.ts", "js"].map((x) => `dist/${e}.${x}`),
    );
    expect(packed).toEqual(
      ["LICENSE", "PROVENANCE.md", "README.md", ...dist, "package.json"].sort(),
    );
  });

  it("gives the same names to import and require, and no deep path", () => {
    const names = `const m = await import("@shelveslabs/game-criteria"); const c = await import("@shelveslabs/game-criteria/contract");
      console.log(JSON.stringify([Object.keys(m).sort(), Object.keys(c).sort()]));`;
    const required = `const m = require("@shelveslabs/game-criteria"); const c = require("@shelveslabs/game-criteria/contract");
      console.log(JSON.stringify([Object.keys(m).sort(), Object.keys(c).sort()]));`;
    const expected = [VALUES, ["CONTRACT"]];
    expect(JSON.parse(node(["--input-type=module", "-e", names]))).toEqual(expected);
    expect(JSON.parse(node(["--input-type=commonjs", "-e", required]))).toEqual(expected);
    const deep = `require.resolve("@shelveslabs/game-criteria/dist/index.js")`;
    expect(() => node(["--input-type=commonjs", "-e", deep])).toThrow();
  });

  it("declares the same names, with the types, in both declaration files", () => {
    for (const file of ["index.d.ts", "index.d.cts"]) {
      expect(exportedNames(join(installed, "dist", file))).toEqual([...VALUES, ...TYPES].sort());
    }
    for (const file of ["contract.d.ts", "contract.d.cts"]) {
      expect(exportedNames(join(installed, "dist", file))).toEqual(["CONTRACT", ...CONTRACT_TYPES]);
    }
  });

  it("type-checks a consumer that imports or requires it", () => {
    writeFileSync(join(folder, "consumer.mts"), CONSUMER);
    writeFileSync(join(folder, "consumer.cts"), CONSUMER);
    expect(typeErrors([join(folder, "consumer.mts"), join(folder, "consumer.cts")])).toEqual([]);
  }, 30_000);

  it("runs every case of the contract fixture with the Engine alone", () => {
    writeFileSync(join(folder, "run.mjs"), RUN);
    const { cases, wrong } = JSON.parse(node(["run.mjs"]));
    expect(wrong).toEqual([]);
    expect(cases).toBeGreaterThan(250);
  });
});
