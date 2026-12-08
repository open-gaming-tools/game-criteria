// What an editor needs to know of the stored options a filter type reads: names, kinds, values,
// units, bounds and defaults. Texts and controls belong to each product's editor.
import type { OptionValue } from "@santojon/resolver";

/** `currency` is whole units of the store's currency; `seconds` counts from the epoch. */
export type OptionUnit = "days" | "hours" | "minutes" | "MiB" | "percent" | "currency" | "seconds";

/** A stored option a filter type's definition reads. */
export interface StoredOption {
  readonly name: string;
  readonly kind: "number" | "numbers" | "text" | "texts" | "choice";
  /** A choice's values in order, as stored text, or the values each of a list's texts may take. */
  readonly values?: readonly string[];
  readonly unit?: OptionUnit;
  readonly min?: number;
  readonly max?: number;
  /** What the definition reads when the option is missing. */
  readonly default?: OptionValue["default"];
}

export const PERCENT = { unit: "percent", min: 0, max: 100 } as const;

// When a game came out or was bought: before or after a time, or not known. A time of 0 sets no
// bound.
export const DATED: readonly StoredOption[] = [
  { name: "op", kind: "choice", values: ["unknown", "before", "after"], default: "after" },
  { name: "ts", kind: "number", unit: "seconds" },
];
