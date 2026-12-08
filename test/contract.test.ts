// A consumer that holds only the Engine and the package's entries runs the contract fixture.
import {
  type Cell,
  type Condition,
  type ItemId,
  type Request,
  resolve,
  type Snapshot,
  type Sort,
} from "@santojon/resolver";
import { describe, expect, it } from "vitest";
import { CONTRACT, type ContractGame } from "../src/contract";
import { FIELDS, FILTERS, SORTS } from "../src/index";

const SOCIAL_AND_PRICE = FIELDS.filter((f) => f.dependsOnAccount).map((f) => f.id);

function cellsOf(field: string, games: readonly ContractGame[]): Map<ItemId, Cell> {
  return new Map(
    games.map((g) => {
      const value = g.values[field];
      const cell: Cell = value === undefined ? { state: "unknown" } : { state: "known", value };
      return [g.id, cell];
    }),
  );
}

function snapshotOf(games: readonly ContractGame[]): Snapshot {
  return {
    items: games.map((g) => g.id),
    fields: Object.fromEntries(FIELDS.map((f) => [f.id, f.type])),
    cells: new Map(FIELDS.map((f) => [f.id, cellsOf(f.id, games)])),
  };
}

function ids(snapshot: Snapshot, more: Partial<Request>): readonly ItemId[] {
  const request: Request = {
    source: { kind: "filter" },
    limit: 10_000,
    viewId: "contract",
    seed: 1,
    clock: CONTRACT.clock,
    definitions: { filters: FILTERS, sorts: SORTS },
    ...more,
  };
  return resolve(request, snapshot).ids;
}

const filtered = (snapshot: Snapshot, condition: Condition) =>
  ids(snapshot, { source: { kind: "filter", condition } });
const sorted = (snapshot: Snapshot, sort: Sort) => ids(snapshot, { sort });

// The fixture's games with the social and price fields unknown, as from a platform without
// friends' activity or a store's prices.
const withoutAccountData = CONTRACT.games.map((g) => ({
  id: g.id,
  values: Object.fromEntries(
    Object.entries(g.values).filter(([field]) => !SOCIAL_AND_PRICE.includes(field)),
  ),
}));

describe("the contract fixture", () => {
  const snapshot = snapshotOf(CONTRACT.games);

  it("gives every filter case's games, negated and not", () => {
    const wrong = CONTRACT.filters.filter((c) => {
      return JSON.stringify(filtered(snapshot, c.condition)) !== JSON.stringify(c.ids);
    });
    expect(wrong.map((c) => c.name)).toEqual([]);
    expect(CONTRACT.filters.filter((c) => c.condition.negate).length).toBeGreaterThan(100);
  });

  it("gives every sort case's order", () => {
    const wrong = CONTRACT.sorts.filter((c) => {
      return JSON.stringify(sorted(snapshot, c.sort)) !== JSON.stringify(c.ids);
    });
    expect(wrong.map((c) => c.name)).toEqual([]);
  });

  it("has a case for every filter type and sort key, over every field", () => {
    const types = new Set(CONTRACT.filters.map((c) => c.condition.filter));
    const keys = new Set(CONTRACT.sorts.map((c) => c.sort.keys));
    expect(Object.keys(FILTERS).filter((t) => !types.has(t))).toEqual([]);
    expect(Object.keys(SORTS).filter((k) => !keys.has(String(k)))).toEqual([]);
    const known = (field: string) => CONTRACT.games.some((g) => g.values[field] !== undefined);
    expect(FIELDS.filter((f) => !known(f.id)).map((f) => f.id)).toEqual([]);
  });

  it("passes no game on a social or price type without the account's data", () => {
    const bare = snapshotOf(withoutAccountData);
    const types = [
      "friendsPlayingNow",
      "friendsPlayedRecently",
      "friends",
      "discount",
      "priceRange",
    ];
    const passed = CONTRACT.filters
      .filter((c) => types.includes(c.condition.filter) && !c.condition.negate)
      .filter((c) => filtered(bare, c.condition).length > 0);
    expect(passed.map((c) => c.name)).toEqual([]);
  });

  it("holds unknown values, invented accounts and ties in the Engine's order", () => {
    const unknown = CONTRACT.games.filter((g) => Object.keys(g.values).length < FIELDS.length);
    expect(unknown.length).toBeGreaterThan(10);
    const owners = CONTRACT.games.flatMap((g) => {
      const value = g.values["game.friendOwners"];
      return Array.isArray(value) ? value : [];
    });
    expect(new Set(owners)).toEqual(new Set(["friend-1", "friend-2", "friend-3"]));
    const owned = CONTRACT.sorts.find((c) => c.name === "owned_games")?.ids ?? [];
    expect(owned.slice(2)).toEqual(
      CONTRACT.games.map((g) => g.id).filter((id) => !owned.slice(0, 2).includes(id)),
    );
  });
});
