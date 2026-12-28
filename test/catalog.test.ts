import {
  type Condition,
  type FilterCondition,
  type Request,
  type Schema,
  validateRequest,
} from "@santojon/resolver";
import { describe, expect, it } from "vitest";
import * as achievements from "../src/achievements";
import * as activity from "../src/activity";
import * as compatibility from "../src/compatibility";
import { CONTRACT } from "../src/contract";
import {
  FIELDS,
  FILTERS,
  type GameField,
  OPTIONS,
  SORTS,
  type StoredOption,
  type Use,
} from "../src/index";
import * as languages from "../src/languages";
import * as library from "../src/library";
import * as seasonal from "../src/seasonal";
import * as social from "../src/social";
import * as storage from "../src/storage";
import * as store from "../src/store";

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
friendsLastPlayed datetime filter social account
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
languages set filter store
interfaceLanguages set filter store
audioLanguages set filter store
subtitleLanguages set filter store
interfaceLanguagesComplete boolean filter store
audioLanguagesComplete boolean filter store
subtitleLanguagesComplete boolean filter store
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
  "gameLanguage",
  "reviewScore",
  "releaseDate",
  "purchaseDate",
  "comingSoon",
  "achievements",
  "achievementPercentRange",
  "neverCompleted",
  "seasonalTheme",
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

const JOINED = [
  "discount",
  "priceRange",
  "vrSupport",
  "genres",
  "categories",
  "multiplayerType",
  "gameLanguage",
];

function typeText({ type, unit }: GameField): string {
  const values = "values" in type && type.values ? `:${type.values.join(",")}` : "";
  return `${type.kind}${values}${unit ? `/${unit}` : ""}`;
}

function described(field: GameField): string {
  const uses = field.uses.length === 2 ? "both" : field.uses[0];
  const account = field.dependsOnAccount ? " account" : "";
  return `${field.id.slice("game.".length)} ${typeText(field)} ${uses} ${field.family}${account}`;
}

// The fields one use may read: a field read for another use is not declared there.
const schemaFor = (use: Use): Schema => ({
  fields: Object.fromEntries(FIELDS.filter((f) => f.uses.includes(use)).map((f) => [f.id, f.type])),
});

const SAMPLES: Record<Exclude<StoredOption["kind"], "choice">, unknown> = {
  number: 1,
  numbers: [1],
  text: "a",
  texts: ["a"],
};

const storedValues = (o: StoredOption): readonly unknown[] => {
  if (o.kind === "choice") return o.values ?? [];
  if (o.values) return [o.kind === "texts" ? o.values : o.values[0]];
  return [SAMPLES[o.kind]];
};

// Every branch a definition can take: each choice's values crossed, every other option stored,
// and none stored at all.
function storedForms(filter: string): FilterCondition[] {
  const forms = (OPTIONS[filter] ?? []).reduce<Record<string, unknown>[]>(
    (all, o) => all.flatMap((form) => storedValues(o).map((v) => ({ ...form, [o.name]: v }))),
    [{}],
  );
  return [{ filter }, ...forms.map((options) => ({ filter, options }))];
}

function findings(more: Partial<Request>, use: Use): string[] {
  const request: Request = {
    source: { kind: "filter" },
    limit: 1,
    viewId: "catalog",
    seed: 1,
    clock: CONTRACT.clock,
    definitions: { filters: FILTERS, sorts: SORTS },
    ...more,
  };
  return validateRequest(request, schemaFor(use)).map((d) => `${d.code} at ${d.path.join(".")}`);
}

const filterFindings = (condition: Condition) =>
  findings({ source: { kind: "filter", condition } }, "filter");
// The language of a game is read by at least one kind of support.
const readable = ({ filter, options }: FilterCondition) =>
  filter !== "gameLanguage" ||
  [options?.interface, options?.subtitles, options?.audio].includes("true");
const everySort = (): Partial<Request> => ({ sort: { keys: Object.keys(SORTS) } });

describe("the catalog", () => {
  it("holds the fields of the table, in its order", () => {
    const table = TABLE.trim().split("\n");
    expect(FIELDS.map(described)).toEqual(table);
    expect(new Set(FIELDS.map((f) => f.id)).size).toBe(66);
    expect(FIELDS.filter((f) => !/^game\.[a-zA-Z]+$/.test(f.id))).toEqual([]);
  });

  it("reads only its own fields, each for its use and with an operator its type offers", () => {
    const forms = Object.keys(FILTERS).flatMap(storedForms);
    expect(forms.filter(readable).flatMap(filterFindings)).toEqual([]);
    const unread = new Set(forms.filter((c) => !readable(c)).flatMap(filterFindings));
    expect([...unread]).toEqual(["filter.unreadable at source.condition.options.language"]);
    expect(findings(everySort(), "sort")).toEqual([]);
    expect(findings(everySort(), "filter").length).toBeGreaterThan(0);
    const offered = { field: "game.name", operator: "greaterThan", value: 1 } as const;
    expect(filterFindings(offered)).toEqual(["operator.notOffered at source.condition.operator"]);
  });

  it("lists the filter types and sort keys in order, joined where a composite reads them", () => {
    expect(Object.keys(FILTERS)).toEqual(FILTER_ORDER);
    expect(Object.keys(SORTS)).toEqual(SORT_ORDER);
    const joined = Object.entries(FILTERS).filter(([, d]) => d.joined);
    expect(joined.map(([id]) => id).sort()).toEqual([...JOINED].sort());
  });

  it("takes every family's filter types and sort keys once", () => {
    const filters = [...FAMILIES, languages, seasonal].flatMap((family) =>
      Object.keys(family.FILTERS),
    );
    const sorts = FAMILIES.flatMap((family) => Object.keys(family.SORTS));
    expect(filters.sort()).toEqual([...FILTER_ORDER].sort());
    expect(sorts.sort()).toEqual([...SORT_ORDER].sort());
  });
});
