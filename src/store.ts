// The store: who made a game, how it is listed, scored and priced, and when it comes out. The
// joined types read fields that games outside the library carry too.
import type { FilterDefinition, SortDefinition } from "@santojon/resolver";
import {
  all,
  anyOf,
  BY_NAME,
  dated,
  descending,
  ifStored,
  NO_BOUND,
  review,
  storeSet,
  unlessBlank,
} from "./conditions";
import { DATED, type StoredOption, PERCENT } from "./options";

export const FILTERS = {
  developer: { condition: anyOf("game.developers", "developers") },
  publisher: { condition: anyOf("game.publishers", "publishers") },
  // A game without a price never passes.
  discount: {
    condition: all(
      {
        field: "game.discount",
        operator: "greaterThanOrEqual",
        value: { option: "minDiscount", default: 0 },
        ifUnknown: false,
      },
      {
        field: "game.discount",
        operator: "lessThanOrEqual",
        value: { option: "maxDiscount", default: 100 },
        ifUnknown: false,
      },
    ),
    joined: true,
  },
  // Prices are never negative, so the default lower bound only asks for a price.
  priceRange: {
    condition: all(
      {
        field: "game.price",
        operator: "greaterThanOrEqual",
        value: { option: "minPrice", default: 0 },
        ifUnknown: false,
      },
      ifStored("maxPrice", {
        field: "game.price",
        operator: "lessThanOrEqual",
        value: { option: "maxPrice", default: NO_BOUND },
        ifUnknown: false,
      }),
    ),
    joined: true,
  },
  genres: { condition: anyOf("game.genres", "genres"), joined: true },
  categories: { condition: anyOf("game.storeCategories", "categories"), joined: true },
  franchise: {
    condition: unlessBlank("franchise", {
      field: "game.franchise",
      operator: "contains",
      value: { option: "franchise" },
      ifUnknown: false,
    }),
  },
  multiplayerType: {
    condition: {
      field: "game.playModes",
      operator: "has",
      value: { option: "kind", default: "any" },
      unknownAs: [],
    },
    joined: true,
  },
  storeTag: { condition: storeSet("game.storeTags", "tags", { matchMarks: false }) },
  storeCategory: { condition: storeSet("game.storeCategoryIds", "ids") },
  reviewScore: {
    condition: {
      option: "source",
      cases: { steam: review("game.reviewPercent") },
      otherwise: review("game.metacritic"),
    },
  },
  releaseDate: { condition: dated("game.releaseDate") },
  comingSoon: {
    condition: {
      field: "game.releaseDate",
      operator: "greaterThan",
      value: { secondsAgo: 0 },
      ifUnknown: false,
    },
  },
} satisfies Readonly<Record<string, FilterDefinition>>;

// How a stored list of tags or ids is matched: every one, or any.
const MODE: StoredOption = { name: "mode", kind: "choice", values: ["all", "any"], default: "any" };

export const OPTIONS = {
  developer: [{ name: "developers", kind: "texts" }],
  publisher: [{ name: "publishers", kind: "texts" }],
  discount: [
    { name: "minDiscount", kind: "number", ...PERCENT, default: 0 },
    { name: "maxDiscount", kind: "number", ...PERCENT, default: 100 },
  ],
  priceRange: [
    { name: "minPrice", kind: "number", unit: "currency", min: 0, default: 0 },
    { name: "maxPrice", kind: "number", unit: "currency", min: 0 },
  ],
  genres: [{ name: "genres", kind: "texts" }],
  categories: [{ name: "categories", kind: "texts" }],
  franchise: [{ name: "franchise", kind: "text" }],
  multiplayerType: [
    {
      name: "kind",
      kind: "choice",
      values: ["any", "single", "multi", "coop", "online", "local", "local_coop", "local_versus"],
      default: "any",
    },
  ],
  storeTag: [{ name: "tags", kind: "texts" }, MODE],
  storeCategory: [{ name: "ids", kind: "texts" }, MODE],
  reviewScore: [
    { name: "source", kind: "choice", values: ["steam", "metacritic"], default: "metacritic" },
    { name: "op", kind: "choice", values: ["<=", ">="], default: ">=" },
    { name: "value", kind: "number", min: 0, max: 100, default: 0 },
  ],
  releaseDate: DATED,
} satisfies Readonly<Record<string, readonly StoredOption[]>>;

export const SORTS = {
  release_date: { parts: [descending("game.releaseDate")] },
  metacritic: { parts: [descending("game.metacritic")] },
  review_score: { parts: [descending("game.reviewPercent")] },
  price_low: { parts: [{ field: "game.price", unknownAs: 999_999 }, BY_NAME] },
  discount_high: { parts: [descending("game.discount"), BY_NAME] },
  original_price_high: { parts: [descending("game.originalPrice"), BY_NAME] },
} satisfies Readonly<Record<string, SortDefinition>>;
