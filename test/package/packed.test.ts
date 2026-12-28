// The packed package, installed in an empty folder beside the Engine alone, as a consumer gets it.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..", "..");
const folder = mkdtempSync(join(tmpdir(), "game-criteria-packed-"));
const installed = join(folder, "node_modules", "@open-gaming-tools", "game-criteria");

const VALUES = [
  "FIELDS",
  "FILTERS",
  "OPTIONS",
  "PLATFORM_LANGUAGES",
  "PLAY_MODE_CATEGORIES",
  "SCHEMA",
  "SORTS",
  "STATUS_GROUPS",
  "VERSION",
  "addedTime",
  "deviceRating",
  "discountOf",
  "friendOwners",
  "friendsLastPlayed",
  "friendsOwning",
  "friendsPlayedRecently",
  "friendsPlayingNow",
  "friendsTrend",
  "groupsOf",
  "installedOf",
  "isShortcut",
  "kindOf",
  "knownTime",
  "languageValues",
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
  "LanguageValues",
  "ListedLanguages",
  "OptionUnit",
  "StoreCategories",
  "Use",
];
const CONTRACT_TYPES = [
  "ContractFilterCase",
  "ContractFixture",
  "ContractGame",
  "ContractLibrary",
  "ContractSortCase",
  "ContractSourceCase",
];

// Each case of the fixture through the Engine, with nothing but the two installed packages.
const RUN = `
import { resolve, snapshotFrom } from "@santojon/resolver";
import { FILTERS, SCHEMA, SORTS } from "@open-gaming-tools/game-criteria";
import { CONTRACT } from "@open-gaming-tools/game-criteria/contract";

const records = (games) => games.map((g) => ({ id: g.id, ...g.values }));
const { snapshot } = snapshotFrom(records(CONTRACT.games), SCHEMA, { outside: records(CONTRACT.outside) });
const definitions = { filters: FILTERS, sorts: SORTS };
const seasonal = snapshotFrom(records(CONTRACT.seasonal.games), SCHEMA).snapshot;
const run = (more, over = snapshot) =>
  resolve({ source: { kind: "filter" }, limit: 10000, viewId: "contract", seed: 1, clock: CONTRACT.clock, definitions, ...more }, over).ids;
const same = (ids, c) => JSON.stringify(ids) === JSON.stringify(c.ids);
const filter = (condition) => ({ source: { kind: "filter", condition } });
const wrong = [
  ...CONTRACT.filters.filter((c) => !same(run(filter(c.condition)), c)),
  ...CONTRACT.seasonal.filters.filter((c) => !same(run(filter(c.condition), seasonal), c)),
  ...CONTRACT.sorts.filter((c) => !same(run({ sort: c.sort }), c)),
  ...CONTRACT.sources.filter(({ source, sort, rankings, ids }) => !same(run({ source, sort, rankings }), { ids })),
];
const cases = [CONTRACT.filters, CONTRACT.seasonal.filters, CONTRACT.sorts, CONTRACT.sources].flat().length;
console.log(JSON.stringify({ cases, wrong: wrong.map((c) => c.name) }));
`;

const CONSUMER = `
import { resolve, type Schema } from "@santojon/resolver";
import { FIELDS, FILTERS, type StoredOption, type GameField, OPTIONS, SCHEMA, SORTS, VERSION } from "@open-gaming-tools/game-criteria";
import { CONTRACT, type ContractFixture } from "@open-gaming-tools/game-criteria/contract";

const fields: readonly GameField[] = FIELDS;
const options: readonly StoredOption[] = OPTIONS.installed ?? [];
const fixture: ContractFixture = CONTRACT;
const schema: Schema = SCHEMA;
export const used = [fields, options, fixture, schema, { filters: FILTERS, sorts: SORTS }, VERSION, resolve];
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
  it("holds the builds, the readme, the changelog, the license and the provenance, and no source or test", () => {
    const dist = ["contract", "index"].flatMap((e) =>
      ["cjs", "d.cts", "d.ts", "js"].map((x) => `dist/${e}.${x}`),
    );
    expect(packed).toEqual(
      ["CHANGELOG.md", "LICENSE", "PROVENANCE.md", "README.md", ...dist, "package.json"].sort(),
    );
  });

  it("gives the same names to import and require, and no deep path", () => {
    const names = `const m = await import("@open-gaming-tools/game-criteria"); const c = await import("@open-gaming-tools/game-criteria/contract");
      console.log(JSON.stringify([Object.keys(m).sort(), Object.keys(c).sort()]));`;
    const required = `const m = require("@open-gaming-tools/game-criteria"); const c = require("@open-gaming-tools/game-criteria/contract");
      console.log(JSON.stringify([Object.keys(m).sort(), Object.keys(c).sort()]));`;
    const expected = [VALUES, ["CONTRACT"]];
    expect(JSON.parse(node(["--input-type=module", "-e", names]))).toEqual(expected);
    expect(JSON.parse(node(["--input-type=commonjs", "-e", required]))).toEqual(expected);
    const deep = `require.resolve("@open-gaming-tools/game-criteria/dist/index.js")`;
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
    expect(cases).toBeGreaterThan(560);
  });
});
