// The library: what the platform's own list says of a game, from its flags and name to its
// collections, kind and status.
import type { FilterDefinition, SortDefinition } from "@santojon/resolver";
import { anyOf, BY_NAME, descending, flag, unlessBlank } from "./conditions";
import { STATUS_GROUPS } from "./normalize";
import type { StoredOption } from "./options";

// The kinds a stored list may name, with the names earlier stored forms used.
const KINDS = {
  game: "game",
  software: "software",
  application: "software",
  tool: "tool",
  demo: "demo",
  dlc: "dlc",
  video: "video",
  soundtrack: "soundtrack",
  music: "soundtrack",
  config: "config",
  beta: "beta",
  other: "other",
  shortcut: "shortcut",
  link: "shortcut",
};

export const FILTERS = {
  installed: { condition: flag("game.installed") },
  favorites: { condition: flag("game.favorite") },
  nonSteam: { condition: flag("game.nonSteam") },
  updatePending: { condition: flag("game.updatePending") },
  cloudAvailable: { condition: flag("game.cloudSaves") },
  familySharing: { condition: flag("game.familyShared") },
  hidden: {
    condition: {
      option: "mode",
      ifMissing: { field: "game.hidden", operator: "equals", value: false, unknownAs: false },
      cases: {
        exclude: { field: "game.hidden", operator: "equals", value: false, unknownAs: false },
        only: flag("game.hidden"),
      },
    },
  },
  nameIncludes: {
    condition: {
      field: "game.name",
      operator: "contains",
      value: { option: "text", default: "" },
      unknownAs: "",
    },
  },
  nameRegex: {
    condition: {
      field: "game.name",
      operator: "matches",
      value: { option: "pattern", default: "" },
      unknownAs: "",
    },
  },
  collection: {
    condition: unlessBlank("collectionId", {
      field: "game.collections",
      operator: "has",
      value: { option: "collectionId" },
      matchCase: true,
      unknownAs: [],
    }),
  },
  appIdList: {
    condition: unlessBlank("appIds", {
      field: "game.appId",
      operator: "isAnyOf",
      value: { option: "appIds" },
    }),
  },
  shortcutType: {
    condition: {
      field: "game.kind",
      operator: "isAnyOf",
      value: { option: "kinds", default: ["game"], map: KINDS },
      ifUnknown: false,
    },
  },
  appStatus: {
    condition: {
      field: "game.statusGroups",
      operator: "hasAnyOf",
      value: { option: "groups", default: [] },
      unknownAs: [],
    },
  },
  parserCategories: { condition: anyOf("game.launcherTags", "tags") },
} satisfies Readonly<Record<string, FilterDefinition>>;

export const OPTIONS = {
  hidden: [{ name: "mode", kind: "choice", values: ["exclude", "only"], default: "exclude" }],
  nameIncludes: [{ name: "text", kind: "text", default: "" }],
  nameRegex: [{ name: "pattern", kind: "text", default: "" }],
  collection: [{ name: "collectionId", kind: "text" }],
  appIdList: [{ name: "appIds", kind: "numbers" }],
  shortcutType: [{ name: "kinds", kind: "texts", values: Object.keys(KINDS), default: ["game"] }],
  appStatus: [{ name: "groups", kind: "texts", values: Object.keys(STATUS_GROUPS), default: [] }],
  parserCategories: [{ name: "tags", kind: "texts" }],
} satisfies Readonly<Record<string, readonly StoredOption[]>>;

export const SORTS = {
  alphabetical: { parts: [BY_NAME] },
  app_status: { parts: [{ field: "game.displayStatus", unknownAs: 0 }] },
  owned_games: { parts: [descending("game.owned", false)] },
  family_shared_games: { parts: [descending("game.familyShared", false)] },
} satisfies Readonly<Record<string, SortDefinition>>;
