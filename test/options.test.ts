import { describe, expect, it } from "vitest";
import { FIELDS, FILTERS, type StoredOption, OPTIONS, STATUS_GROUPS } from "../src/index";
import { nodes } from "./walk";

// A bound stored as something other than a number sets none, and the definitions say so with the
// largest number; the metadata gives no default there.
const NO_BOUND = Number.MAX_VALUE;

const KEYS = ["name", "kind", "values", "unit", "min", "max", "default"];

const valuesOf = (id: string) => {
  const type = FIELDS.find((f) => f.id === id)?.type;
  return type && "values" in type ? type.values : undefined;
};

// The options a definition reads, each with the default it gives one, if any.
function readOptions(id: string): Map<string, unknown> {
  const read = new Map<string, unknown>();
  const named = nodes(FILTERS[id]).filter((node) => typeof node.option === "string");
  for (const { option, default: given } of named) {
    read.set(String(option), given ?? read.get(String(option)));
  }
  return read;
}

const stated = (o: StoredOption) => (o.kind === "choice" ? undefined : o.default);
const expectedDefault = (value: unknown) => (value === NO_BOUND ? undefined : value);

function defaultProblems(id: string): string[] {
  const read = readOptions(id);
  return (OPTIONS[id] ?? [])
    .filter((o) => stated(o) !== undefined || o.kind !== "choice")
    .filter((o) => JSON.stringify(stated(o)) !== JSON.stringify(expectedDefault(read.get(o.name))))
    .map((o) => `${id}.${o.name}`);
}

describe("the option metadata", () => {
  it("names every option each definition reads, and no other", () => {
    expect(Object.keys(OPTIONS)).toEqual(Object.keys(FILTERS));
    for (const id of Object.keys(FILTERS)) {
      const named = (OPTIONS[id] ?? []).map((o) => o.name).sort();
      expect(named, id).toEqual([...readOptions(id).keys()].sort());
    }
  });

  it("gives the default each definition reads, a choice's among its values", () => {
    expect(Object.keys(FILTERS).flatMap(defaultProblems)).toEqual([]);
    const choices = Object.values(OPTIONS)
      .flat()
      .filter((o) => o.kind === "choice" && o.default !== undefined);
    expect(choices.filter((o) => !o.values?.includes(String(o.default)))).toEqual([]);
  });

  it("leaves only the seasonal date and the language without a default among the choices", () => {
    const open = Object.values(OPTIONS)
      .flat()
      .filter((o) => o.kind === "choice" && o.default === undefined);
    expect(open.map((o) => o.name)).toEqual(["language", "theme"]);
  });

  it("takes the values of a list from the field it is compared with", () => {
    const levels = (id: string) => OPTIONS[id]?.find((o) => o.name === "levels")?.values;
    expect(levels("deviceCompatibility")).toEqual(valuesOf("game.deviceCompatibility"));
    expect(levels("vrSupport")).toEqual(valuesOf("game.vr"));
    expect(OPTIONS.libraryLocation?.[1]?.values).toEqual(valuesOf("game.storage"));
    expect(OPTIONS.appStatus?.[0]?.values).toEqual(Object.keys(STATUS_GROUPS));
    // The kinds, with the names earlier stored forms used beside the ones they read as.
    expect(
      OPTIONS.shortcutType?.[0]?.values?.filter((k) => !valuesOf("game.kind")?.includes(k)),
    ).toEqual(["application", "music", "link"]);
  });

  it("holds units and bounds, and no text, key or control", () => {
    const all = Object.values(OPTIONS).flat();
    expect(all.flatMap((o) => Object.keys(o)).filter((k) => !KEYS.includes(k))).toEqual([]);
    const percent = all.filter((o) => o.unit === "percent");
    expect(percent.map((o) => `${o.min} ${o.max}`)).toEqual(Array(percent.length).fill("0 100"));
    expect(OPTIONS.priceRange?.map((o) => `${o.unit} ${o.min}`)).toEqual([
      "currency 0",
      "currency 0",
    ]);
    expect(OPTIONS.releaseDate?.[1]).toEqual({ name: "ts", kind: "number", unit: "seconds" });
  });
});
