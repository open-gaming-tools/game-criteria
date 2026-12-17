// Friends: who plays a game now, who played it lately and who owns it. Without friends' activity
// these pass no game.
import type {
  DefinedField,
  Definition,
  FilterDefinition,
  SortDefinition,
} from "@santojon/resolver";
import { all, DAY, descending, FAILS, flag } from "./conditions";
import type { StoredOption } from "./options";

// At least one of the friends, or as many as `min` asks.
function ownedBy(min?: number): Definition {
  return {
    match: "weighted",
    conditions: {
      option: "friends",
      each: { field: "game.friendOwners", operator: "has", matchCase: true, ifUnknown: false },
    },
    threshold: min ?? { option: "min", default: 1 },
  };
}

// Within `days` of the last time friends played the game; a platform that gives no times says
// only whether friends played it lately, and `days` then sets no window.
const playedWithin: Definition = {
  match: "any",
  conditions: [
    {
      field: "game.friendsLastPlayed",
      operator: "greaterThanOrEqual",
      value: { secondsAgo: { option: "days", default: 14, times: DAY } },
      ifUnknown: false,
    },
    all(
      { field: "game.friendsLastPlayed", operator: "isUnknown" },
      flag("game.friendsPlayedRecently"),
    ),
  ],
};

function owning(min?: number): DefinedField {
  return {
    field: "game.friendsOwning",
    operator: "greaterThanOrEqual",
    value: min ?? { option: "min", default: 1 },
    unknownAs: 0,
  };
}

export const FILTERS = {
  friendsPlayingNow: {
    condition: {
      field: "game.friendsPlayingNow",
      operator: "greaterThan",
      value: 0,
      unknownAs: 0,
    },
  },
  friendsPlayedRecently: {
    condition: {
      option: "days",
      cases: { "0": FAILS },
      otherwise: playedWithin,
    },
  },
  friends: {
    condition: {
      option: "friends",
      ifMissing: { option: "min", cases: { "0": owning(1) }, otherwise: owning() },
      ifEmpty: { option: "min", cases: { "0": owning(1) }, otherwise: owning() },
      otherwise: { option: "min", cases: { "0": ownedBy(1) }, otherwise: ownedBy() },
    },
  },
} satisfies Readonly<Record<string, FilterDefinition>>;

export const OPTIONS = {
  // 0 days passes no game; a fraction of a day is a window of hours or minutes.
  friendsPlayedRecently: [{ name: "days", kind: "number", unit: "days", default: 14 }],
  friends: [
    { name: "friends", kind: "texts" },
    // 0 reads as 1.
    { name: "min", kind: "number", default: 1 },
  ],
} satisfies Readonly<Record<string, readonly StoredOption[]>>;

export const SORTS = {
  friends_playing_now: { parts: [descending("game.friendsPlayingNow")] },
  most_friends_owning: { parts: [descending("game.friendsOwning")] },
  trending_among_friends: { parts: [descending("game.friendsTrend")] },
} satisfies Readonly<Record<string, SortDefinition>>;
