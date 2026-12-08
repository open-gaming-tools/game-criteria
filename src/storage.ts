// Storage: where a game is installed, here or on another of the account's devices, and how much
// space it takes.
import type { FilterDefinition, SortDefinition } from "@santojon/resolver";
import { all, descending, flag, ifStored, NO_BOUND, not, PASSES } from "./conditions";
import { STORAGE } from "./fields";
import type { StoredOption } from "./options";

const HERE = "game.installed";
const THERE = "game.installedElsewhere";
const REMOTE_ONLY = all(flag(THERE), not(flag(HERE)));

export const FILTERS = {
  remotePlayLocation: {
    condition: {
      option: "mode",
      cases: {
        local: flag(HERE),
        "local-only": all(flag(HERE), not(flag(THERE))),
        remote: flag(THERE),
        "remote-only": REMOTE_ONLY,
        both: all(flag(HERE), flag(THERE)),
      },
      otherwise: REMOTE_ONLY,
    },
  },
  libraryLocation: {
    condition: {
      option: "libraryIds",
      ifMissing: {
        field: "game.storage",
        operator: "isAnyOf",
        value: { option: "category", default: "internal" },
        ifUnknown: false,
      },
      ifEmpty: PASSES,
      otherwise: {
        field: "game.libraryFolder",
        operator: "isAnyOf",
        value: { option: "libraryIds" },
        matchCase: true,
        ifUnknown: false,
      },
    },
  },
  installedSizeRange: {
    condition: all(
      { field: "game.sizeOnDisk", operator: "greaterThan", value: 0, ifUnknown: false },
      {
        field: "game.sizeOnDisk",
        operator: "greaterThanOrEqual",
        value: { option: "minMB", default: 0 },
        ifUnknown: false,
      },
      ifStored("maxMB", {
        field: "game.sizeOnDisk",
        operator: "lessThanOrEqual",
        value: { option: "maxMB", default: NO_BOUND },
        ifUnknown: false,
      }),
    ),
  },
} satisfies Readonly<Record<string, FilterDefinition>>;

export const OPTIONS = {
  remotePlayLocation: [
    {
      name: "mode",
      kind: "choice",
      values: ["local", "local-only", "remote", "remote-only", "both"],
      default: "remote-only",
    },
  ],
  libraryLocation: [
    { name: "libraryIds", kind: "texts" },
    { name: "category", kind: "choice", values: STORAGE, default: "internal" },
  ],
  installedSizeRange: [
    { name: "minMB", kind: "number", unit: "MiB", default: 0 },
    { name: "maxMB", kind: "number", unit: "MiB" },
  ],
} satisfies Readonly<Record<string, readonly StoredOption[]>>;

export const SORTS = {
  size_on_disk: { parts: [descending("game.sizeOnDisk")] },
} satisfies Readonly<Record<string, SortDefinition>>;
