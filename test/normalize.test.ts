import { describe, expect, it } from "vitest";
import {
  addedTime,
  deviceRating,
  discountOf,
  type FriendsActivity,
  friendOwners,
  friendsLastPlayed,
  friendsOwning,
  friendsPlayedRecently,
  friendsPlayingNow,
  friendsTrend,
  groupsOf,
  installedOf,
  isShortcut,
  kindOf,
  knownTime,
  PLAY_MODE_CATEGORIES,
  playModesOf,
  ratingOf,
  STATUS_GROUPS,
  sizeInMiB,
  statusGroupsOf,
} from "../src/index";

const MIB = 1_048_576;

const friends: FriendsActivity = {
  playingNow: { "7": 2 },
  playedRecently: [7],
  owners: { "7": ["a", "b", "a"] },
  lastPlayed: { "7": 1_790_000_000_000, "9": 0 },
};
const noOwners: FriendsActivity = { playingNow: {}, playedRecently: [] };

// Each normalization over raw values, with what it gives; undefined is unknown.
const CASES: [string, () => unknown, unknown][] = [
  ["a time of 0", () => knownTime(0), undefined],
  ["a time below 0", () => knownTime(-5), undefined],
  ["a time", () => knownTime(1000), 1000],
  ["no time", () => knownTime(undefined), undefined],
  ["added, bought", () => addedTime(2000, 1000), 2000],
  ["added, never bought", () => addedTime(0, 1000), 1000],
  ["added, neither", () => addedTime(undefined, 0), undefined],
  ["a size", () => sizeInMiB(2 * MIB, true), 2],
  ["0 bytes installed", () => sizeInMiB(0, true), 0],
  ["0 bytes not installed", () => sizeInMiB(0, false), undefined],
  ["0 bytes, no flag", () => sizeInMiB(0, undefined), undefined],
  ["no size", () => sizeInMiB(undefined, true), undefined],
  ["music", () => kindOf("music"), "soundtrack"],
  ["an application", () => kindOf("application"), "software"],
  ["another kind", () => kindOf("dlc"), "dlc"],
  ["no kind", () => kindOf(undefined), undefined],
  ["a shortcut", () => isShortcut("shortcut"), true],
  ["a game", () => isShortcut("game"), false],
  ["a shortcut on the disk", () => installedOf("shortcut", undefined, 10), true],
  ["an empty shortcut", () => installedOf("shortcut", undefined, 0), false],
  ["a shortcut with no size", () => installedOf("shortcut", undefined, undefined), false],
  ["a shortcut said not installed", () => installedOf("shortcut", false, 100), false],
  ["a game without the flag", () => installedOf("game", undefined, 100), false],
  ["a game installed", () => installedOf("game", true, 0), true],
  ["no rating", () => ratingOf(undefined), "unknown"],
  ["a rating", () => ratingOf("verified"), "verified"],
  ["the family's rating", () => deviceRating(true, "playable", "verified"), "playable"],
  ["no rating for the family", () => deviceRating(true, undefined, "verified"), "unknown"],
  ["no rating by family", () => deviceRating(false, "playable", "verified"), "verified"],
  [
    "updating",
    () => groupsOf(6),
    ["downloading", "reconfiguring", "downloading_only", "staging", "committing"],
  ],
  ["launching", () => groupsOf(1), ["running", "launching"]],
  ["a status in no group", () => groupsOf(99), []],
  ["an expired license", () => groupsOf(27), ["unavailable"]],
  ["a status", () => statusGroupsOf(11, "game", true), ["installed_idle"]],
  ["a shortcut installed", () => statusGroupsOf(undefined, "shortcut", true), ["installed_idle"]],
  [
    "a shortcut not installed",
    () => statusGroupsOf(undefined, "shortcut", false),
    ["not_installed"],
  ],
  ["a game without status", () => statusGroupsOf(undefined, "game", true), undefined],
  [
    "categories by name and id",
    () => playModesOf({ categories: ["Single-player", "Online Co-op"], categoryIds: [24, 39] }),
    ["any", "single", "coop", "online", "local", "local_coop"],
  ],
  [
    "categories by name",
    () => playModesOf({ categories: ["MULTI PLAYER", "Online PvP"] }),
    ["any", "multi", "online"],
  ],
  [
    "the versus category",
    () => playModesOf({ categories: [], categoryIds: [37] }),
    ["local", "local_versus"],
  ],
  ["no categories", () => playModesOf({ categories: [] }), []],
  ["friends playing", () => friendsPlayingNow(friends, 7), 2],
  ["no friend playing", () => friendsPlayingNow(friends, 8), 0],
  ["playing, no activity", () => friendsPlayingNow(undefined, 7), undefined],
  ["played recently", () => friendsPlayedRecently(friends, 7), true],
  ["not played recently", () => friendsPlayedRecently(friends, 8), false],
  ["recently, no activity", () => friendsPlayedRecently(undefined, 7), undefined],
  ["last played by friends", () => friendsLastPlayed(friends, 7), 1_790_000_000_000],
  ["never played by friends", () => friendsLastPlayed(friends, 8), undefined],
  ["played by friends at 0", () => friendsLastPlayed(friends, 9), undefined],
  ["last played, no times", () => friendsLastPlayed(noOwners, 7), undefined],
  ["last played, no activity", () => friendsLastPlayed(undefined, 7), undefined],
  // A repeated owner counts once.
  ["owning", () => friendsOwning(friends, 7), 2],
  ["owned by none", () => friendsOwning(friends, 8), 0],
  ["owning, no owners", () => friendsOwning(noOwners, 7), undefined],
  ["owners", () => friendOwners(friends, 7), ["a", "b"]],
  ["no owner", () => friendOwners(friends, 8), []],
  ["owners, no owners", () => friendOwners(noOwners, 7), undefined],
  ["the trend", () => friendsTrend(friends, 7), 22],
  ["no trend", () => friendsTrend(friends, 8), 0],
  ["the trend without owners", () => friendsTrend({ ...noOwners, playingNow: { "7": 1 } }, 7), 10],
  ["the trend, no activity", () => friendsTrend(undefined, 7), undefined],
  ["a discount", () => discountOf({ discount: 40 }), 40],
  ["a price without discount", () => discountOf({}), 0],
  ["no price", () => discountOf(undefined), undefined],
];

describe("the normalizations", () => {
  it.each(CASES)("read %s, the same twice", (_name, normalize, expected) => {
    expect(normalize()).toEqual(expected);
    expect(normalize()).toEqual(expected);
  });

  it("give the status groups and the store's categories for local play", () => {
    expect(Object.keys(STATUS_GROUPS)).toHaveLength(15);
    expect(STATUS_GROUPS.queued).toEqual([19, 18, 23, 22]);
    expect(STATUS_GROUPS.unavailable).toEqual([17, 27, 30, 31]);
    expect(PLAY_MODE_CATEGORIES).toEqual({
      local: [24, 37, 39],
      local_coop: [39],
      local_versus: [37],
    });
  });
});
