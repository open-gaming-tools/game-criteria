// The fields of a game, in the order a consumer lists them. The families interleave in that
// order, so the fields are one list, each with its family as data.
import type { FieldType, Schema } from "@santojon/resolver";

/** The groups the fields, filter types and sort keys fall into. */
export type Family =
  | "library"
  | "activity"
  | "compatibility"
  | "storage"
  | "store"
  | "social"
  | "achievements";

/** What a field is read for. */
export type Use = "filter" | "sort";

/** A value a game may have. */
export interface GameField {
  /** `game.<name>`. */
  readonly id: string;
  readonly type: FieldType;
  readonly unit?: "minutes" | "MiB";
  readonly uses: readonly Use[];
  /** True for the friends' and the price fields, which differ between accounts. */
  readonly dependsOnAccount: boolean;
  readonly family: Family;
}

const BOTH: readonly Use[] = ["filter", "sort"];
const FILTER: readonly Use[] = ["filter"];
const SORT: readonly Use[] = ["sort"];

const BOOLEAN: FieldType = { kind: "boolean" };
const NUMBER: FieldType = { kind: "number" };
const PERCENTAGE: FieldType = { kind: "percentage" };
const DURATION: FieldType = { kind: "duration" };
const STRING: FieldType = { kind: "string" };
const DATETIME: FieldType = { kind: "datetime" };
const SET: FieldType = { kind: "set" };
export const RATINGS: readonly string[] = ["unknown", "unsupported", "playable", "verified"];
export const VR_LEVELS: readonly string[] = ["none", "supported", "only"];
// A memory card is external.
export const STORAGE: readonly string[] = ["internal", "external", "network"];

const RATING: FieldType = { kind: "enum", values: RATINGS };
const KIND: FieldType = {
  kind: "enum",
  values: [
    "game",
    "software",
    "tool",
    "demo",
    "dlc",
    "video",
    "soundtrack",
    "config",
    "beta",
    "other",
    "shortcut",
  ],
};

function field(name: string, type: FieldType, family: Family, uses = BOTH): GameField {
  return { id: `game.${name}`, type, uses, dependsOnAccount: false, family };
}

const perAccount = (f: GameField): GameField => ({ ...f, dependsOnAccount: true });
const inUnit = (f: GameField, unit: GameField["unit"]): GameField => ({ ...f, unit });

/** The fields of a game, under `game.`, in the order a product lists them. */
export const FIELDS: readonly GameField[] = [
  field("appId", NUMBER, "library"),
  field("inLibrary", BOOLEAN, "library", FILTER),
  field("name", STRING, "library", FILTER),
  field("sortName", STRING, "library", SORT),
  field("installed", BOOLEAN, "library"),
  field("installedElsewhere", BOOLEAN, "storage"),
  field("favorite", BOOLEAN, "library"),
  field("hidden", BOOLEAN, "library"),
  field("nonSteam", BOOLEAN, "library"),
  field("updatePending", BOOLEAN, "library"),
  field("cloudSaves", BOOLEAN, "library"),
  field("familyShared", BOOLEAN, "library"),
  field("owned", BOOLEAN, "library"),
  field("availableHere", BOOLEAN, "compatibility"),
  field("streamed", BOOLEAN, "library"),
  perAccount(field("friendsPlayedRecently", BOOLEAN, "social")),
  perAccount(field("friendsLastPlayed", DATETIME, "social", FILTER)),
  field("kind", KIND, "library"),
  field("deckCompatibility", RATING, "compatibility"),
  field("steamosCompatibility", RATING, "compatibility"),
  field("machineCompatibility", RATING, "compatibility"),
  field("frameCompatibility", RATING, "compatibility"),
  field("deviceCompatibility", RATING, "compatibility"),
  field(
    "controllerSupport",
    { kind: "enum", values: ["none", "partial", "full"] },
    "compatibility",
  ),
  field("vr", { kind: "enum", values: VR_LEVELS }, "compatibility"),
  field("storage", { kind: "enum", values: STORAGE }, "storage"),
  field("libraryFolder", STRING, "storage"),
  inUnit(field("playtime", DURATION, "activity"), "minutes"),
  inUnit(field("playtimeTwoWeeks", DURATION, "activity"), "minutes"),
  field("lastPlayed", DATETIME, "activity"),
  field("purchaseDate", DATETIME, "activity"),
  field("recentActivity", DATETIME, "activity", FILTER),
  field("added", DATETIME, "activity"),
  field("releaseDate", DATETIME, "store"),
  inUnit(field("sizeOnDisk", NUMBER, "storage"), "MiB"),
  field("metacritic", NUMBER, "store"),
  field("reviewPercent", PERCENTAGE, "store"),
  field("achievementPercent", PERCENTAGE, "achievements"),
  field("achievementsUnlocked", NUMBER, "achievements"),
  perAccount(field("friendsPlayingNow", NUMBER, "social")),
  perAccount(field("friendsOwning", NUMBER, "social")),
  // Ten for each friend playing it now, one for each friend who owns it.
  perAccount(field("friendsTrend", NUMBER, "social", SORT)),
  // In whole currency units.
  perAccount(field("price", NUMBER, "store")),
  perAccount(field("originalPrice", NUMBER, "store")),
  perAccount(field("discount", PERCENTAGE, "store")),
  field("genres", SET, "store"),
  field("storeCategories", SET, "store"),
  field("storeCategoryIds", SET, "store"),
  field("storeTags", SET, "store"),
  field("playModes", SET, "store"),
  // With any support; the next three by the kind of it.
  field("languages", SET, "store", FILTER),
  field("interfaceLanguages", SET, "store", FILTER),
  field("audioLanguages", SET, "store", FILTER),
  field("subtitleLanguages", SET, "store", FILTER),
  // True when the list has every language the store gives that support, else unknown, never false.
  field("interfaceLanguagesComplete", BOOLEAN, "store", FILTER),
  field("audioLanguagesComplete", BOOLEAN, "store", FILTER),
  field("subtitleLanguagesComplete", BOOLEAN, "store", FILTER),
  field("franchise", STRING, "store"),
  field("launcher", STRING, "library"),
  field("developers", SET, "store"),
  field("publishers", SET, "store"),
  field("collections", SET, "library"),
  field("statusGroups", SET, "library"),
  field("displayStatus", NUMBER, "library", SORT),
  perAccount(field("friendOwners", SET, "social", FILTER)),
  field("launcherTags", SET, "library"),
];

/** Each field's type by id, as `snapshotFrom`, `validateRequest` and `dependencies` read a schema. */
export const SCHEMA: Schema = {
  fields: Object.fromEntries(FIELDS.map((f) => [f.id, f.type])),
};
