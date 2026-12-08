// The pieces the filter and sort definitions are built from. Where a value the platform does not
// give should read as zero, false or a failing test, the definition says so with `unknownAs` or
// `ifUnknown`.
import type { DefinedField, Definition, SortPart } from "@santojon/resolver";

export const DAY = 86_400;
// A bound stored as something other than a number sets no bound.
export const NO_BOUND = Number.MAX_VALUE;
export const PASSES: Definition = { match: "all", conditions: [] };
export const FAILS: Definition = { match: "any", conditions: [] };

export const all = (...conditions: Definition[]): Definition => ({ match: "all", conditions });
export const not = (c: DefinedField): DefinedField => ({ ...c, negate: true });
export const flag = (field: string): DefinedField => ({
  field,
  operator: "equals",
  value: true,
  unknownAs: false,
});
// A missing or empty option keeps every game, as an editor left blank does.
export const unlessBlank = (option: string, then: Definition): Definition => ({
  option,
  ifMissing: PASSES,
  ifEmpty: PASSES,
  otherwise: then,
});
export const ifStored = (option: string, then: Definition): Definition => ({
  option,
  ifMissing: PASSES,
  otherwise: then,
});
export const anyOf = (field: string, option: string): Definition =>
  unlessBlank(option, {
    field,
    operator: "hasAnyOf",
    value: { option },
    ifUnknown: false,
  });
export const rating = (field: string): Definition =>
  unlessBlank("levels", {
    field,
    operator: "isAnyOf",
    value: { option: "levels" },
    ifUnknown: false,
  });
// Tags compare without case, marks or punctuation; ids as they are.
export const storeSet = (
  field: string,
  option: string,
  text: Partial<DefinedField> = {},
): Definition =>
  unlessBlank(option, {
    option: "mode",
    cases: { all: { field, operator: "hasAllOf", value: { option }, ifUnknown: false, ...text } },
    otherwise: { field, operator: "hasAnyOf", value: { option }, ifUnknown: false, ...text },
  });
export const sinceDays = (field: string, days: number): DefinedField => ({
  field,
  operator: "greaterThan",
  value: { secondsAgo: days * DAY },
  ifUnknown: false,
});

export function dated(field: string): Definition {
  const at = (operator: "lessThanOrEqual" | "greaterThanOrEqual"): Definition => ({
    option: "ts",
    ifMissing: PASSES,
    cases: { "0": PASSES },
    otherwise: { field, operator, value: { option: "ts", times: 1000 }, ifUnknown: false },
  });
  return {
    option: "op",
    cases: { unknown: { field, operator: "isUnknown" }, before: at("lessThanOrEqual") },
    otherwise: at("greaterThanOrEqual"),
  };
}

export function review(field: string): Definition {
  const value = { option: "value", default: 0 };
  return {
    option: "op",
    cases: { "<=": { field, operator: "lessThanOrEqual", value, ifUnknown: false } },
    otherwise: { field, operator: "greaterThanOrEqual", value, ifUnknown: false },
  };
}

export const descending = (field: string, unknownAs: number | string | boolean = 0): SortPart => ({
  field,
  descending: true,
  unknownAs,
});
export const BY_NAME: SortPart = { field: "game.sortName", unknownAs: "" };
