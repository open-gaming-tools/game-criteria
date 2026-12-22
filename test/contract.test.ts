// A consumer that holds only the Engine and the package's entries runs the contract fixture.
import {
  type Condition,
  type ItemId,
  type Request,
  resolve,
  type Snapshot,
  type Sort,
  snapshotFrom,
} from "@santojon/resolver";
import { describe, expect, it } from "vitest";
import { CONTRACT, type ContractGame } from "../src/contract";
import { FIELDS, FILTERS, playModesOf, SCHEMA, SORTS } from "../src/index";

const SOCIAL_AND_PRICE = FIELDS.filter((f) => f.dependsOnAccount).map((f) => f.id);

const records = (games: readonly ContractGame[]) => games.map((g) => ({ id: g.id, ...g.values }));

function snapshotOf(
  games: readonly ContractGame[],
  outside: readonly ContractGame[] = [],
): Snapshot {
  const { snapshot, diagnostics } = snapshotFrom(records(games), SCHEMA, {
    outside: records(outside),
  });
  expect(diagnostics).toEqual([]);
  return snapshot ?? expect.unreachable();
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

// What a store gives of a game the library does not list, besides its id and name.
const STORE_FIELDS = [
  "game.price",
  "game.originalPrice",
  "game.discount",
  "game.genres",
  "game.storeCategories",
  "game.storeCategoryIds",
  "game.vr",
  "game.playModes",
];

const texts = (value: ContractGame["values"][string]) => (Array.isArray(value) ? value : []);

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

describe("the games outside the library", () => {
  const { outside } = CONTRACT;

  it("have ids of their own and only what a store gives, one of them almost nothing", () => {
    const listed = new Set(CONTRACT.games.map((g) => g.id));
    expect(outside.filter((g) => listed.has(g.id))).toEqual([]);
    const allowed = ["game.appId", "game.name", "game.sortName", "game.inLibrary", ...STORE_FIELDS];
    const fields = new Set(outside.flatMap((g) => Object.keys(g.values)));
    expect([...fields].sort()).toEqual(allowed.sort());
    expect(outside.map((g) => g.values["game.appId"])).toEqual(outside.map((g) => g.id));
    expect(outside.filter((g) => g.values["game.inLibrary"] !== false)).toEqual([]);
    expect(Math.min(...outside.map((g) => Object.keys(g.values).length))).toBe(2);
  });

  it("have a discount with each price, and the play modes their categories give", () => {
    for (const { values } of outside) {
      expect(values["game.discount"] === undefined).toBe(values["game.price"] === undefined);
      const modes = playModesOf({
        categories: texts(values["game.storeCategories"]),
        categoryIds: texts(values["game.storeCategoryIds"]).map(Number),
      });
      expect(texts(values["game.playModes"])).toEqual(modes);
    }
  });

  it("change no filter or sort case", () => {
    const wider = snapshotOf(CONTRACT.games, outside);
    const wrong = [
      ...CONTRACT.filters.filter(
        (c) => JSON.stringify(filtered(wider, c.condition)) !== JSON.stringify(c.ids),
      ),
      ...CONTRACT.sorts.filter(
        (c) => JSON.stringify(sorted(wider, c.sort)) !== JSON.stringify(c.ids),
      ),
    ];
    expect(wrong.map((c) => c.name)).toEqual([]);
  });
});
