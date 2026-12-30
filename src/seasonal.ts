// The seasonal theme: the games that fit a date, by the words in their names and by the rest of
// what is known of them. The date is an option: nothing here knows which one it is today.
import type { DefinedField, Definition, FilterDefinition } from "@santojon/resolver";
import { FAILS } from "./conditions";
import type { StoredOption } from "./options";
import { DATES, type SeasonalDate } from "./seasonal-dates";

const MARKS = String.raw`\u0300-\u036f`;
// What a word may not touch on either side. `\b` takes a letter with a mark for the end of a word,
// and the Engine compiles a pattern without the flag that `\p{L}` needs. Scripts written without
// spaces are left out, so a word beside them still stands alone.
const LETTERS = String.raw`0-9A-Za-z\u00aa\u00b5\u00ba\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u052f\u1e00-\u1fff`;

const withoutMarks = (text: string) =>
  text.normalize("NFD").replace(new RegExp(`[${MARKS}]`, "g"), "");

const codes = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => String.fromCharCode(first + i));

// Each letter with the ones that differ from it only by marks: `a` with `à`, `á`, `ã`, `ầ`…
const MARKED = new Map<string, string>();
for (const letter of [...codes(0xe0, 0x24f), ...codes(0x1e00, 0x1eff)]) {
  const plain = withoutMarks(letter);
  if (letter === letter.toLowerCase()) MARKED.set(plain, (MARKED.get(plain) ?? plain) + letter);
}

function character(c: string): string {
  if (c === " ") return String.raw`\s+`;
  return /[a-z]/.test(c) ? `[${MARKED.get(c) ?? c}][${MARKS}]*` : c;
}

// The same for every spelling that differs only by case or marks.
const spelled = (word: string) => [...withoutMarks(word).toLowerCase()].map(character).join("");

const holds = (words: readonly string[]): DefinedField => ({
  field: "game.name",
  operator: "matches",
  value: `(?<![${LETTERS}])(?:${words.join("|")})(?![${LETTERS}])`,
  ifUnknown: false,
});

const restOf = ({ rest = [] }: SeasonalDate): Definition => ({ match: "any", conditions: rest });

// A word that says little needs another word of the date or the rest beside it. Two spellings of
// one word are one word.
function named(date: SeasonalDate): Definition {
  if (!date.words) return FAILS;
  const words = date.words.split(", ");
  const firm = words.filter((w) => !w.endsWith("*")).map(spelled);
  const weak = new Set(words.filter((w) => w.endsWith("*")).map((w) => spelled(w.slice(0, -1))));
  return {
    match: "weighted",
    conditions: [holds(firm), ...[...weak].map((w) => holds([w])), restOf(date)],
    weights: [2],
    threshold: 2,
  };
}

const unlessOff = (option: string, then: Definition): Definition => ({
  option,
  cases: { false: FAILS },
  otherwise: then,
});

const fits = (date: SeasonalDate): Definition => ({
  match: "any",
  conditions: [unlessOff("words", named(date)), unlessOff("tags", restOf(date))],
});

export const FILTERS = {
  seasonalTheme: {
    condition: {
      option: "theme",
      cases: Object.fromEntries(Object.entries(DATES).map(([id, date]) => [id, fits(date)])),
      otherwise: FAILS,
    },
  },
} satisfies Readonly<Record<string, FilterDefinition>>;

const ON: Pick<StoredOption, "kind" | "values" | "default"> = {
  kind: "choice",
  values: ["true", "false"],
  default: "true",
};

export const OPTIONS = {
  // Without a date no game passes, so there is no default.
  seasonalTheme: [
    { name: "theme", kind: "choice", values: Object.keys(DATES) },
    { name: "words", ...ON },
    { name: "tags", ...ON },
  ],
} satisfies Readonly<Record<string, readonly StoredOption[]>>;
