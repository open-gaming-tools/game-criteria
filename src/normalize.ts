// How a platform's raw values read as field values, each from its arguments alone. Undefined is
// unknown, never zero or false.

/** A time, or undefined for 0, which is how a platform says it has none. */
export const knownTime = (time: number | undefined) =>
  typeof time === "number" && time > 0 ? time : undefined;

/** The purchase time, else when the game was added. */
export const addedTime = (purchased: number | undefined, added: number | undefined) =>
  knownTime(purchased) ?? knownTime(added);

/** In MiB; a size of 0 on a game not installed is no size. */
export function sizeInMiB(bytes: number | undefined, installed: boolean | undefined) {
  if (bytes === undefined || (bytes === 0 && installed !== true)) return undefined;
  return bytes / 1_048_576;
}

const KIND: Readonly<Record<string, string>> = { music: "soundtrack", application: "software" };

/** The kind under the catalog's name: `soundtrack` for `music`, `software` for `application`. */
export const kindOf = (kind: string | undefined) =>
  kind === undefined ? undefined : (KIND[kind] ?? kind);

/** Whether the kind is a shortcut. */
export const isShortcut = (kind: string | undefined) => kind === "shortcut";

/** A shortcut the platform gives no flag for is installed when it takes space on the disk. */
export const installedOf = (
  kind: string | undefined,
  installed: boolean | undefined,
  bytes: number | undefined,
) => (isShortcut(kind) && installed === undefined ? (bytes ?? 0) > 0 : installed === true);

/** A compatibility rating; `unknown` when the platform gives none, as it rates every game. */
export const ratingOf = (rating: string | undefined) => rating ?? "unknown";

/** This device's rating: its family's from a platform that rates by family, else the Deck's. */
export const deviceRating = (
  byFamily: boolean,
  family: string | undefined,
  deck: string | undefined,
) => ratingOf(byFamily ? family : deck);

// The platform's display statuses each status group holds.
const UPDATING = 6;
const DOWNLOADING = 7;
const VALIDATING = 5;
const INSTALLING = 3;
const RUNNING = 4;
const LAUNCHING = 1;
const UPDATE_PAUSED = 18;
const UPDATE_QUEUED = 19;
const DOWNLOAD_PAUSED = 22;
const DOWNLOAD_QUEUED = 23;
const READY_TO_INSTALL = 9;
const READY_TO_LAUNCH = 11;
const FAMILY_SHARING_UNAVAILABLE = 17;
const LICENSE_EXPIRED = 27;
const GUEST_PASS_AVAILABLE = 30;
const FOR_PURCHASE = 31;

/** The display statuses in each status group. */
export const STATUS_GROUPS: Readonly<Record<string, readonly number[]>> = {
  downloading: [UPDATING, DOWNLOADING, VALIDATING],
  queued: [UPDATE_QUEUED, UPDATE_PAUSED, DOWNLOAD_QUEUED, DOWNLOAD_PAUSED],
  installing: [INSTALLING],
  running: [RUNNING, LAUNCHING],
  launching: [LAUNCHING],
  reconfiguring: [UPDATING],
  validating: [VALIDATING],
  downloading_only: [DOWNLOADING, UPDATING],
  staging: [UPDATING],
  committing: [UPDATING],
  update_queued: [UPDATE_QUEUED],
  update_paused: [UPDATE_PAUSED],
  not_installed: [READY_TO_INSTALL],
  installed_idle: [READY_TO_LAUNCH],
  unavailable: [FAMILY_SHARING_UNAVAILABLE, LICENSE_EXPIRED, GUEST_PASS_AVAILABLE, FOR_PURCHASE],
};

/** The status groups a display status falls in. */
export const groupsOf = (status: number): string[] =>
  Object.entries(STATUS_GROUPS)
    .filter(([, statuses]) => statuses.includes(status))
    .map(([group]) => group);

/** A shortcut the platform gives no status for is idle once installed. */
export function statusGroupsOf(
  status: number | undefined,
  kind: string | undefined,
  installed: boolean,
) {
  if (status !== undefined) return groupsOf(status);
  if (!isShortcut(kind)) return undefined;
  return installed ? ["installed_idle"] : ["not_installed"];
}

const SHARED_SCREEN = 24;
const SHARED_SCREEN_VERSUS = 37;
const SHARED_SCREEN_COOP = 39;

/** The store's category ids each local play mode holds. */
export const PLAY_MODE_CATEGORIES: Readonly<Record<string, readonly number[]>> = {
  local: [SHARED_SCREEN, SHARED_SCREEN_VERSUS, SHARED_SCREEN_COOP],
  local_coop: [SHARED_SCREEN_COOP],
  local_versus: [SHARED_SCREEN_VERSUS],
};

const PLAY_MODES_BY_NAME: Readonly<Record<string, RegExp>> = {
  any: /player|coop|multi|online/,
  single: /single.player/,
  multi: /multi.player|multi.online/,
  coop: /co.?op/,
  online: /online/,
};

/** The store's categories of a game, by name and by the store's id. */
export interface StoreCategories {
  readonly categories: readonly string[];
  readonly categoryIds?: readonly number[];
}

/** The play modes of a game, from its store categories: the local ones by id, the rest by name. */
export function playModesOf(entry: StoreCategories): string[] {
  const ids = entry.categoryIds ?? [];
  const names = entry.categories.map((n) => n.toLowerCase());
  const byId = Object.keys(PLAY_MODE_CATEGORIES).filter((mode) =>
    PLAY_MODE_CATEGORIES[mode]?.some((id) => ids.includes(id)),
  );
  const byName = Object.keys(PLAY_MODES_BY_NAME).filter((mode) =>
    names.some((n) => PLAY_MODES_BY_NAME[mode]?.test(n)),
  );
  return [...byName, ...byId];
}

/** What a platform knows of the account's friends. */
export interface FriendsActivity {
  /** Friends in each game now, by app id. */
  readonly playingNow: Readonly<Record<string, number>>;
  readonly playedRecently: readonly number[];
  /** The friends who own each game, by app id, as opaque account ids. */
  readonly owners?: Readonly<Record<string, readonly string[]>>;
  /**
   * The last time any friend played each game, by app id, in milliseconds since the epoch.
   * @since 0.2.0
   */
  readonly lastPlayed?: Readonly<Record<string, number>>;
}

/** How many friends play the game now. */
export const friendsPlayingNow = (friends: FriendsActivity | undefined, appId: number) =>
  friends ? (friends.playingNow[String(appId)] ?? 0) : undefined;

/** Whether friends played the game recently. */
export const friendsPlayedRecently = (friends: FriendsActivity | undefined, appId: number) =>
  friends?.playedRecently.includes(appId);

/**
 * The last time any friend played the game; unknown without the times, or for a game they hold
 * none for.
 * @since 0.2.0
 */
export const friendsLastPlayed = (friends: FriendsActivity | undefined, appId: number) =>
  knownTime(friends?.lastPlayed?.[String(appId)]);

/** How many friends own the game. */
export function friendsOwning(friends: FriendsActivity | undefined, appId: number) {
  return friendOwners(friends, appId)?.length;
}

/** The friends who own the game, as opaque account ids, each once. */
export function friendOwners(friends: FriendsActivity | undefined, appId: number) {
  const owners = friends?.owners;
  return owners ? [...new Set(owners[String(appId)] ?? [])] : undefined;
}

/** A number that ranks games by the friends playing them, then by the friends owning them. */
export function friendsTrend(friends: FriendsActivity | undefined, appId: number) {
  if (!friends) return undefined;
  const playing = friends.playingNow[String(appId)] ?? 0;
  return playing * 10 + (friendOwners(friends, appId)?.length ?? 0);
}

/** A known price's discount, 0 without one. */
export const discountOf = (price: { readonly discount?: number } | undefined) =>
  price ? (price.discount ?? 0) : undefined;
