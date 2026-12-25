// A consumer that holds only the Engine and the package's entries runs the contract fixture.
import {
  type Condition,
  type ItemId,
  type Request,
  resolve,
  type Snapshot,
  type Sort,
  type Source,
  snapshotFrom,
  validateRequest,
} from "@santojon/resolver";
import { describe, expect, it } from "vitest";
import { CONTRACT, type ContractGame, type ContractSourceCase } from "../src/contract";
import { FIELDS, FILTERS, OPTIONS, playModesOf, SCHEMA, SORTS } from "../src/index";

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

const requestOf = (more: Partial<Request>): Request => ({
  source: { kind: "filter" },
  limit: 10_000,
  viewId: "contract",
  seed: 1,
  clock: CONTRACT.clock,
  definitions: { filters: FILTERS, sorts: SORTS },
  ...more,
});

const ids = (snapshot: Snapshot, more: Partial<Request>): readonly ItemId[] =>
  resolve(requestOf(more), snapshot).ids;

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

// The dates a name says nothing about, and those that go by the name alone.
const NO_WORDS = ["winter-sale", "spring-sale", "summer-sale", "autumn-sale", "next-fest"];
const NO_REST = [
  "christmas",
  "world-cup",
  "brazil-independence",
  "fourth-of-july",
  "halloween",
  "childrens-day",
  "easter",
  "thanksgiving",
  "golden-week",
  "diwali",
  "hanami",
  "desktop-companion",
  "shop-keeper",
  "sheep",
  "rhythm",
  "dinos-vs-robots",
  "racing",
  "witch",
  "fighting",
  "real-time-strategy",
  "mountaineering",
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

const sourced = ({ source, sort, rankings }: ContractSourceCase) => ({ source, sort, rankings });
const childrenOf = (source: Source): Source[] =>
  source.kind === "composite" ? source.children.map((c) => c.source) : [];
const itemsOf = (source: Source): readonly ItemId[] =>
  source.kind === "provided" ? (source.items ?? []) : childrenOf(source).flatMap(itemsOf);

// The filter type a source's joined games are read by alone, with its negation.
function joinedType(source: Source): string[] {
  const condition = source.kind === "composite" ? source.joinedFilter : undefined;
  if (!condition || !("filter" in condition)) return [];
  return [condition.negate ? `not ${condition.filter}` : condition.filter];
}

describe("the source cases", () => {
  const { outside, sources } = CONTRACT;
  const snapshot = snapshotOf(CONTRACT.games, outside);
  const holdsOutside = (c: ContractSourceCase) =>
    itemsOf(c.source).some((id) => outside.some((g) => g.id === id));

  it("give their games in order", () => {
    const given = sources.map((c) => ({ name: c.name, ids: ids(snapshot, sourced(c)) }));
    expect(given).toEqual(sources.map((c) => ({ name: c.name, ids: c.ids })));
  });

  it("are requests without a finding, each under a name of its own", () => {
    const found = sources.flatMap((c) => validateRequest(requestOf(sourced(c)), SCHEMA));
    expect(found).toEqual([]);
    expect(new Set(sources.map((c) => c.name)).size).toBe(sources.length);
  });

  it("join and filter games of the library alone, and with games outside it", () => {
    const parts = ["union", "intersection", "nested", "child-filter", "joined"];
    for (const part of [...parts, "weighted", "ranking"]) {
      const cases = sources.filter((c) => c.name.startsWith(part));
      expect(new Set(cases.map(holdsOutside)), part).toEqual(new Set([true, false]));
    }
  });

  it("read every joined type on the joined games, negated and not, without an unknown one", () => {
    const joined = Object.keys(FILTERS).filter((type) => FILTERS[type]?.joined);
    const read = sources.filter(holdsOutside).flatMap((c) => joinedType(c.source));
    expect(new Set(read)).toEqual(new Set(joined.flatMap((type) => [type, `not ${type}`])));
  });
});

describe("the seasonal library", () => {
  const { games, filters } = CONTRACT.seasonal;
  const snapshot = snapshotOf(games);
  const theme = (c: (typeof filters)[number]) => String(c.condition.options?.theme);

  it("gives every case's games", () => {
    const given = filters.map((c) => ({ name: c.name, ids: filtered(snapshot, c.condition) }));
    expect(given).toEqual(filters.map((c) => ({ name: c.name, ids: c.ids })));
    expect(new Set(filters.map((c) => c.name)).size).toBe(filters.length);
  });

  it("has a game for the words and one for the rest of every date that has them", () => {
    const passing = (part: string) =>
      filters.filter((c) => c.name.endsWith(part) && c.ids.length > 0).map(theme);
    const without = (part: string) =>
      (OPTIONS.seasonalTheme?.[0]?.values ?? []).filter((id) => !passing(part).includes(id));
    expect(without("by its words")).toEqual(NO_WORDS);
    expect(without("by its rest")).toEqual(NO_REST);
  });
});
