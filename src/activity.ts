// Activity: when a game was played, bought and added, and for how long it was played.
import type { FilterDefinition, SortDefinition } from "@santojon/resolver";
import { all, DAY, dated, descending, ifStored, NO_BOUND, sinceDays } from "./conditions";
import { DATED, type StoredOption } from "./options";

export const FILTERS = {
  // The purchase time, else when the game was added.
  isNew: { condition: sinceDays("game.added", 14) },
  playedWithinDays: {
    condition: {
      field: "game.lastPlayed",
      operator: "greaterThanOrEqual",
      value: { secondsAgo: { option: "days", default: 7, times: DAY } },
      unknownAs: 0,
    },
  },
  neglected: {
    condition: {
      field: "game.lastPlayed",
      operator: "lessThan",
      value: { secondsAgo: { option: "days", default: 30, times: DAY } },
      ifUnknown: false,
    },
  },
  playtimeRange: {
    condition: all(
      ifStored("minHours", {
        field: "game.playtime",
        operator: "greaterThanOrEqual",
        value: { option: "minHours", default: 0, times: 60 },
        unknownAs: 0,
      }),
      ifStored("maxHours", {
        field: "game.playtime",
        operator: "lessThanOrEqual",
        value: { option: "maxHours", default: NO_BOUND, times: 60 },
        unknownAs: 0,
      }),
    ),
  },
  recentlyActive: {
    condition: {
      field: "game.playtimeTwoWeeks",
      operator: "greaterThanOrEqual",
      value: { option: "minMinutes", default: 1 },
      unknownAs: 0,
    },
  },
  playedOnce: {
    condition: all(
      { field: "game.playtime", operator: "greaterThan", value: 0, unknownAs: 0 },
      {
        field: "game.playtime",
        operator: "lessThanOrEqual",
        value: { option: "maxMinutes", default: 60 },
        unknownAs: 0,
      },
    ),
  },
  purchaseDate: { condition: dated("game.purchaseDate") },
} satisfies Readonly<Record<string, FilterDefinition>>;

export const OPTIONS = {
  playedWithinDays: [{ name: "days", kind: "number", unit: "days", default: 7 }],
  neglected: [{ name: "days", kind: "number", unit: "days", default: 30 }],
  playtimeRange: [
    { name: "minHours", kind: "number", unit: "hours", default: 0 },
    { name: "maxHours", kind: "number", unit: "hours" },
  ],
  recentlyActive: [{ name: "minMinutes", kind: "number", unit: "minutes", default: 1 }],
  playedOnce: [{ name: "maxMinutes", kind: "number", unit: "minutes", default: 60 }],
  purchaseDate: DATED,
} satisfies Readonly<Record<string, readonly StoredOption[]>>;

export const SORTS = {
  recent: { parts: [descending("game.lastPlayed")] },
  playtime: { parts: [descending("game.playtime")] },
  added: { parts: [descending("game.added"), { field: "game.appId", descending: true }] },
} satisfies Readonly<Record<string, SortDefinition>>;
