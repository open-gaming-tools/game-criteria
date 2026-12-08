import { OPERATORS } from "@santojon/resolver";
import { describe, expect, it } from "vitest";
import * as achievements from "../src/achievements";
import * as activity from "../src/activity";
import * as compatibility from "../src/compatibility";
import { FIELDS, FILTERS, type GameField, SORTS, type Use } from "../src/index";
import * as library from "../src/library";
import * as social from "../src/social";
import * as storage from "../src/storage";
import * as store from "../src/store";
import { nodes } from "./walk";

const FAMILIES = [library, activity, compatibility, storage, store, social, achievements];

const RATING = "enum:unknown,unsupported,playable,verified";

// Each field: name, type (with its values or unit), uses, family, and whether it depends on the
// account.
const TABLE = `
appId number both library
inLibrary boolean filter library
name string filter library
sortName string sort library
installed boolean both library
installedElsewhere boolean both storage
favorite boolean both library
hidden boolean both library
nonSteam boolean both library
updatePending boolean both library
cloudSaves boolean both library
familyShared boolean both library
owned boolean both library
availableHere boolean both compatibility
streamed boolean both library
friendsPlayedRecently boolean both social account
kind enum:game,software,tool,demo,dlc,video,soundtrack,config,beta,other,shortcut both library
deckCompatibility ${RATING} both compatibility
steamosCompatibility ${RATING} both compatibility
machineCompatibility ${RATING} both compatibility
frameCompatibility ${RATING} both compatibility
deviceCompatibility ${RATING} both compatibility
controllerSupport enum:none,partial,full both compatibility
vr enum:none,supported,only both compatibility
storage enum:internal,external,network both storage
libraryFolder string both storage
playtime duration/minutes both activity
playtimeTwoWeeks duration/minutes both activity
lastPlayed datetime both activity
purchaseDate datetime both activity
recentActivity datetime filter activity
added datetime both activity
releaseDate datetime both store
sizeOnDisk number/MiB both storage
metacritic number both store
reviewPercent percentage both store
achievementPercent percentage both achievements
achievementsUnlocked number both achievements
friendsPlayingNow number both social account
friendsOwning number both social account
friendsTrend number sort social account
price number both store account
originalPrice number both store account
discount percentage both store account
genres set both store
storeCategories set both store
storeCategoryIds set both store
storeTags set both store
playModes set both store
franchise string both store
launcher string both library
developers set both store
publishers set both store
collections set both library
statusGroups set both library
displayStatus number sort library
friendOwners set filter social account
launcherTags set both library
`;

const FILTER_ORDER = [
  "installed",
  "favorites",
  "nonSteam",
  "updatePending",
  "cloudAvailable",
  "familySharing",
  "hidden",
  "isNew",
  "deckCompatibility",
  "steamosCompatibility",
  "machineCompatibility",
  "frameCompatibility",
  "deviceCompatibility",
  "systemCompatibility",
  "playedWithinDays",
  "neglected",
  "playtimeRange",
  "recentlyActive",
  "playedOnce",
  "nameIncludes",
  "nameRegex",
  "collection",
  "developer",
  "publisher",
  "appIdList",
  "controllerSupport",
  "remotePlayLocation",
  "libraryLocation",
  "shortcutType",
  "appStatus",
  "discount",
  "priceRange",
  "friendsPlayingNow",
  "friendsPlayedRecently",
  "friends",
  "vrSupport",
  "genres",
  "categories",
  "franchise",
  "multiplayerType",
  "installedSizeRange",
  "parserCategories",
  "storeTag",
  "storeCategory",
  "reviewScore",
  "releaseDate",
  "purchaseDate",
  "comingSoon",
  "achievements",
  "achievementPercentRange",
  "neverCompleted",
];

const SORT_ORDER = [
  "alphabetical",
  "recent",
  "playtime",
  "release_date",
  "size_on_disk",
  "metacritic",
  "review_score",
  "added",
  "app_status",
  "deck_compat",
  "controller_support",
  "price_low",
  "discount_high",
  "original_price_high",
  "friends_playing_now",
  "most_friends_owning",
  "trending_among_friends",
  "owned_games",
  "family_shared_games",
  "completion_percent",
  "closest_to_completion",
];

const JOINED = ["discount", "priceRange", "vrSupport", "genres", "categories", "multiplayerType"];

function typeText({ type, unit }: GameField): string {
  const values = "values" in type && type.values ? `:${type.values.join(",")}` : "";
  return `${type.kind}${values}${unit ? `/${unit}` : ""}`;
}

function described(field: GameField): string {
  const uses = field.uses.length === 2 ? "both" : field.uses[0];
  const account = field.dependsOnAccount ? " account" : "";
  return `${field.id.slice("game.".length)} ${typeText(field)} ${uses} ${field.family}${account}`;
}

const byId = new Map(FIELDS.map((f) => [f.id, f] as const));

// What is wrong with a condition or a sort part on a field: not in the catalog, without the use
// its reader needs, or with an operator its type does not offer.
function fieldProblem(node: Readonly<Record<string, unknown>>, use: Use): string | undefined {
  const field = byId.get(String(node.field));
  if (!field?.uses.includes(use)) return `${String(node.field)} for ${use}`;
  const offered: readonly string[] = [...OPERATORS[field.type.kind], "isKnown", "isUnknown"];
  const operator = node.operator;
  return operator === undefined || offered.includes(String(operator))
    ? undefined
    : `${field.id} ${String(operator)}`;
}

function problems(definitions: Readonly<Record<string, unknown>>, use: Use): string[] {
  return nodes(Object.values(definitions))
    .filter((node) => typeof node.field === "string")
    .flatMap((node) => fieldProblem(node, use) ?? []);
}

describe("the catalog", () => {
  it("holds the fields of the table, in its order", () => {
    const table = TABLE.trim().split("\n");
    expect(FIELDS.map(described)).toEqual(table);
    expect(new Set(FIELDS.map((f) => f.id)).size).toBe(58);
    expect(FIELDS.filter((f) => !/^game\.[a-zA-Z]+$/.test(f.id))).toEqual([]);
  });

  it("reads only its own fields, each for its use and with an operator its type offers", () => {
    expect(problems(FILTERS, "filter")).toEqual([]);
    expect(problems(SORTS, "sort")).toEqual([]);
    expect(nodes(Object.values(FILTERS)).filter((n) => "field" in n).length).toBeGreaterThan(60);
  });

  it("lists the filter types and sort keys in order, joined where a composite reads them", () => {
    expect(Object.keys(FILTERS)).toEqual(FILTER_ORDER);
    expect(Object.keys(SORTS)).toEqual(SORT_ORDER);
    const joined = Object.entries(FILTERS).filter(([, d]) => d.joined);
    expect(joined.map(([id]) => id).sort()).toEqual([...JOINED].sort());
  });

  it("takes every family's filter types and sort keys once", () => {
    const filters = FAMILIES.flatMap((family) => Object.keys(family.FILTERS));
    const sorts = FAMILIES.flatMap((family) => Object.keys(family.SORTS));
    expect(filters.sort()).toEqual([...FILTER_ORDER].sort());
    expect(sorts.sort()).toEqual([...SORT_ORDER].sort());
  });
});
