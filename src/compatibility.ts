// Compatibility: the ratings of each kind of device, whether this one can run the game, and its
// controller and VR support.
import type { DefinedField, FilterDefinition, SortDefinition } from "@santojon/resolver";
import { descending, rating } from "./conditions";
import { RATINGS, VR_LEVELS } from "./fields";
import type { StoredOption } from "./options";

// Without levels, any VR support.
const VR: DefinedField = {
  field: "game.vr",
  operator: "isAnyOf",
  value: ["supported", "only"],
  unknownAs: "none",
};

export const FILTERS = {
  deckCompatibility: { condition: rating("game.deckCompatibility") },
  steamosCompatibility: { condition: rating("game.steamosCompatibility") },
  machineCompatibility: { condition: rating("game.machineCompatibility") },
  frameCompatibility: { condition: rating("game.frameCompatibility") },
  deviceCompatibility: { condition: rating("game.deviceCompatibility") },
  // The platform says what this device cannot run; without the flag, it can.
  systemCompatibility: {
    condition: {
      field: "game.availableHere",
      operator: "equals",
      value: true,
      ifUnknown: true,
    },
  },
  controllerSupport: {
    condition: {
      field: "game.controllerSupport",
      operator: "isAnyOf",
      value: {
        option: "min",
        default: 1,
        map: { "0": ["none", "partial", "full"], "1": ["partial", "full"], "2": ["full"] },
      },
      unknownAs: "none",
    },
  },
  vrSupport: {
    condition: {
      option: "levels",
      ifMissing: VR,
      ifEmpty: VR,
      otherwise: {
        field: "game.vr",
        operator: "isAnyOf",
        value: { option: "levels" },
        unknownAs: "none",
      },
    },
    joined: true,
  },
} satisfies Readonly<Record<string, FilterDefinition>>;

const LEVELS: readonly StoredOption[] = [{ name: "levels", kind: "texts", values: RATINGS }];

export const OPTIONS = {
  deckCompatibility: LEVELS,
  steamosCompatibility: LEVELS,
  machineCompatibility: LEVELS,
  frameCompatibility: LEVELS,
  deviceCompatibility: LEVELS,
  controllerSupport: [{ name: "min", kind: "choice", values: ["0", "1", "2"], default: 1 }],
  vrSupport: [{ name: "levels", kind: "texts", values: VR_LEVELS }],
} satisfies Readonly<Record<string, readonly StoredOption[]>>;

export const SORTS = {
  deck_compat: { parts: [descending("game.deckCompatibility", "unknown")] },
  controller_support: { parts: [descending("game.controllerSupport", "none")] },
} satisfies Readonly<Record<string, SortDefinition>>;
