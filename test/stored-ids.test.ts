// The ids consumers store: removing or renaming one breaks their documents.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIELDS, FILTERS, OPTIONS, SORTS } from "../src/index";

interface Stored {
  fields: string[];
  filters: Record<string, Record<string, string[]>>;
  sorts: string[];
}

const stored: Stored = JSON.parse(
  readFileSync(new URL("./stored-ids.json", import.meta.url), "utf8"),
);

// What a stored filter type names that the catalog no longer has: the type, an option or a value.
function missing(id: string, options: Record<string, string[]>): string[] {
  if (!(id in FILTERS)) return [id];
  return Object.entries(options).flatMap(([name, values]) => {
    const option = OPTIONS[id]?.find((o) => o.name === name);
    if (!option) return [`${id}.${name}`];
    return values.filter((v) => !option.values?.includes(v)).map((v) => `${id}.${name}=${v}`);
  });
}

describe("the stored ids", () => {
  it("are all still in the catalog", () => {
    const fields = new Set(FIELDS.map((f) => f.id));
    expect(stored.fields.filter((id) => !fields.has(id))).toEqual([]);
    expect(Object.entries(stored.filters).flatMap(([id, o]) => missing(id, o))).toEqual([]);
    expect(stored.sorts.filter((key) => !(key in SORTS))).toEqual([]);
  });
});
