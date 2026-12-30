// The built entry, read from `dist`: it loads and runs on the language's built-ins alone.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..", "..");
const dist = join(root, "dist");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

// Every normalization, with raw values it reads as known.
const CALLS: [string, unknown[]][] = [
  ["knownTime", [5]],
  ["addedTime", [undefined, 1000]],
  ["sizeInMiB", [1_048_576, true]],
  ["kindOf", ["music"]],
  ["isShortcut", ["shortcut"]],
  ["installedOf", ["shortcut", undefined, 1]],
  ["ratingOf", [undefined]],
  ["deviceRating", [false, undefined, "verified"]],
  ["groupsOf", [6]],
  ["statusGroupsOf", [undefined, "shortcut", true]],
  ["playModesOf", [{ categories: ["Online Co-op"], categoryIds: [24] }]],
  ["languageValues", [["en"], { complete: true, interface: ["en"] }]],
  ["friendsPlayingNow", [{ playingNow: { "1": 2 }, playedRecently: [] }, 1]],
  ["friendsPlayedRecently", [{ playingNow: {}, playedRecently: [1] }, 1]],
  ["friendsLastPlayed", [{ playingNow: {}, playedRecently: [], lastPlayed: { "1": 5 } }, 1]],
  ["friendsOwning", [{ playingNow: {}, playedRecently: [], owners: { "1": ["a"] } }, 1]],
  ["friendOwners", [{ playingNow: {}, playedRecently: [], owners: { "1": ["a"] } }, 1]],
  ["friendsTrend", [{ playingNow: { "1": 1 }, playedRecently: [] }, 1]],
  ["discountOf", [{ discount: 10 }]],
];

const OUTSIDE =
  /globalThis|window|document|setTimeout|setInterval|Date\.now|new Date|fetch|require\(|process\./;

describe("the built entry", () => {
  it("loads and normalizes on the language's built-ins, leaving the global as it found it", () => {
    const context = createContext({ exports: {} });
    const names = () => runInContext("Object.getOwnPropertyNames(globalThis).join()", context);
    const before = names();
    // Wrapped as Node wraps a module, so its own functions stay out of the global.
    const code = readFileSync(join(dist, "index.cjs"), "utf8");
    runInContext(`(function (exports) {\n${code}\n})(exports);`, context);
    const entry = runInContext("exports", context);
    const results = CALLS.map(([name, args]) => entry[name](...args));
    expect(results.filter((r) => r === undefined)).toEqual([]);
    expect(names()).toBe(before);
  });

  it("names no global, timer, clock or `require`", () => {
    for (const file of ["index.js", "index.cjs", "contract.js", "contract.cjs"]) {
      expect(OUTSIDE.exec(readFileSync(join(dist, file), "utf8"))?.[0], file).toBeUndefined();
    }
  });

  it("states the manifest's version in both builds", async () => {
    const esm = await import(pathToFileURL(join(dist, "index.js")).href);
    const cjs = createRequire(import.meta.url)(join(dist, "index.cjs"));
    expect([esm.VERSION, cjs.VERSION]).toEqual([pkg.version, pkg.version]);
  });
});
