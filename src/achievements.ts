// Achievements: how many a game has unlocked and how far it is from complete.
import type { FilterDefinition, SortDefinition } from "@santojon/resolver";
import { all, descending, NO_BOUND, PASSES } from "./conditions";
import { type StoredOption, PERCENT } from "./options";

export const FILTERS = {
  achievements: {
    condition: all(
      {
        field: "game.achievementsUnlocked",
        operator: "greaterThanOrEqual",
        value: { option: "min", default: 1 },
        ifUnknown: false,
      },
      {
        option: "max",
        ifMissing: PASSES,
        cases: { "0": PASSES },
        otherwise: {
          field: "game.achievementsUnlocked",
          operator: "lessThanOrEqual",
          value: { option: "max", default: NO_BOUND },
          ifUnknown: false,
        },
      },
    ),
  },
  achievementPercentRange: {
    condition: all(
      {
        field: "game.achievementPercent",
        operator: "greaterThanOrEqual",
        value: { option: "min", default: 0 },
        ifUnknown: false,
      },
      {
        field: "game.achievementPercent",
        operator: "lessThanOrEqual",
        value: { option: "max", default: 100 },
        ifUnknown: false,
      },
    ),
  },
  neverCompleted: {
    condition: {
      field: "game.achievementPercent",
      operator: "lessThan",
      value: 100,
      ifUnknown: false,
    },
  },
} satisfies Readonly<Record<string, FilterDefinition>>;

export const OPTIONS = {
  achievements: [
    { name: "min", kind: "number", default: 1 },
    // 0 sets no bound.
    { name: "max", kind: "number" },
  ],
  achievementPercentRange: [
    { name: "min", kind: "number", ...PERCENT, default: 0 },
    { name: "max", kind: "number", ...PERCENT, default: 100 },
  ],
} satisfies Readonly<Record<string, readonly StoredOption[]>>;

export const SORTS = {
  completion_percent: { parts: [descending("game.achievementPercent", -1)] },
  // Nearest to done first; the complete ones and those without progress after, as equals.
  closest_to_completion: {
    parts: [
      {
        condition: {
          field: "game.achievementPercent",
          operator: "lessThan",
          value: 100,
          ifUnknown: false,
        },
        descending: true,
      },
      descending("game.achievementPercent", 100),
    ],
  },
} satisfies Readonly<Record<string, SortDefinition>>;
