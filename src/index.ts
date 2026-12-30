// The game criteria: the fields of a game, how a platform's raw values read as them, and filter
// types and sort keys over them with their options, by family, joined in the order a consumer
// lists them.
import type { FilterDefinition, SortDefinition } from "@santojon/resolver";
import * as achievements from "./achievements";
import * as activity from "./activity";
import * as compatibility from "./compatibility";
import * as languages from "./languages";
import * as library from "./library";
import type { StoredOption } from "./options";
import * as seasonal from "./seasonal";
import * as social from "./social";
import * as storage from "./storage";
import * as store from "./store";

export { FIELDS, type Family, type GameField, SCHEMA, type Use } from "./fields";
export {
  type LanguageValues,
  type ListedLanguages,
  languageValues,
  PLATFORM_LANGUAGES,
} from "./languages";
export {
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
  type StoreCategories,
  sizeInMiB,
  statusGroupsOf,
} from "./normalize";
export type { StoredOption, OptionUnit } from "./options";
export { VERSION } from "./version";

const FAMILY_FILTERS = {
  ...library.FILTERS,
  ...activity.FILTERS,
  ...compatibility.FILTERS,
  ...storage.FILTERS,
  ...store.FILTERS,
  ...languages.FILTERS,
  ...social.FILTERS,
  ...achievements.FILTERS,
  ...seasonal.FILTERS,
};

const FAMILY_OPTIONS: Readonly<Record<string, readonly StoredOption[]>> = {
  ...library.OPTIONS,
  ...activity.OPTIONS,
  ...compatibility.OPTIONS,
  ...storage.OPTIONS,
  ...store.OPTIONS,
  ...languages.OPTIONS,
  ...social.OPTIONS,
  ...achievements.OPTIONS,
  ...seasonal.OPTIONS,
};

const FAMILY_SORTS = {
  ...library.SORTS,
  ...activity.SORTS,
  ...compatibility.SORTS,
  ...storage.SORTS,
  ...store.SORTS,
  ...social.SORTS,
  ...achievements.SORTS,
};

// The families interleave here, and the order is part of what a consumer shows.
const FILTER_ORDER: readonly (keyof typeof FAMILY_FILTERS)[] = [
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

const SORT_ORDER: readonly (keyof typeof FAMILY_SORTS)[] = [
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

/** The filter types by id, as an Engine request takes them. */
export const FILTERS: Readonly<Record<string, FilterDefinition>> = Object.fromEntries(
  FILTER_ORDER.map((id) => [id, FAMILY_FILTERS[id]] as const),
);

/** The sort keys by id, as an Engine request takes them. */
export const SORTS: Readonly<Record<string, SortDefinition>> = Object.fromEntries(
  SORT_ORDER.map((key) => [key, FAMILY_SORTS[key]] as const),
);

/** The options each filter type reads, by id, in the same order; none for a type that reads none. */
export const OPTIONS: Readonly<Record<string, readonly StoredOption[]>> = Object.fromEntries(
  FILTER_ORDER.map((id) => [id, FAMILY_OPTIONS[id] ?? []] as const),
);
