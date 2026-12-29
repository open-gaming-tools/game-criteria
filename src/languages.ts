// The languages a game comes in, by its interface, its audio and its subtitles. A platform may say
// only that a game has some support for a language, and a store's lists may not be whole, so what
// neither says is unknown: neither the type nor its negation passes the game on it.
import type { DefinedField, Definition, FilterDefinition } from "@santojon/resolver";
import { all, FAILS, PASSES } from "./conditions";
import type { StoredOption } from "./options";

/**
 * The languages a platform's own summary of a game speaks for, as BCP 47 tags: one it leaves out
 * has no support at all.
 * @since 0.4.0
 */
export const PLATFORM_LANGUAGES: readonly string[] = [
  "en",
  "de",
  "fr",
  "it",
  "ko",
  "es",
  "es-419",
  "zh-CN",
  "zh-TW",
  "ru",
  "th",
  "ja",
  "pt-BR",
  "pt-PT",
  "pl",
  "da",
  "nl",
  "fi",
  "no",
  "sv",
  "hu",
  "cs",
  "ro",
  "tr",
  "bg",
  "el",
  "ar",
  "uk",
  "vi",
];

// Languages only a store's lists speak for. Indonesian and Malay are here because a store may
// number each of them in two ways, and a summary holds one.
const STORE_LANGUAGES =
  "af am as az be bn bs ca ca-ES-valencia chr ckb cy et eu fa fa-AF fil ga gl gu ha he hi hr hy " +
  "id ig is ka kk km kn kok ky lb lt lv mi mk ml mn mr ms mt ne or pa-Arab pa-Guru qu quc rw sco " +
  "sd si sk sl sq sr sw ta te tg ti tk tn tt ug ur uz wo xh yo zu";

const ONLY_STORE = STORE_LANGUAGES.split(" ");
const LANGUAGES = [...PLATFORM_LANGUAGES, ...ONLY_STORE];

/**
 * What a store lists of a game: the languages of each kind of support, a kind it says nothing of
 * left out.
 * @since 0.4.0
 */
export interface ListedLanguages {
  /** Whether a language a list leaves out is one the game does not have that way. */
  readonly complete: boolean;
  readonly interface?: readonly string[];
  readonly audio?: readonly string[];
  readonly subtitles?: readonly string[];
}

/**
 * The values of the language fields of a game; one left out is unknown.
 * @since 0.4.0
 */
export interface LanguageValues {
  readonly languages?: readonly string[];
  readonly interfaceLanguages?: readonly string[];
  readonly audioLanguages?: readonly string[];
  readonly subtitleLanguages?: readonly string[];
  readonly interfaceLanguagesComplete?: true;
  readonly audioLanguagesComplete?: true;
  readonly subtitleLanguagesComplete?: true;
}

const once = (languages: readonly string[]) => [...new Set(languages)];

type List = readonly string[] | undefined;

// What the lists leave out says nothing when all three are empty, since a game comes in some
// language, or when they lack a language of the summary, since they are then older than it.
function speak(summary: readonly string[], lists: readonly List[]): boolean {
  if (lists.includes(undefined)) return true;
  const listed = new Set(lists.flat());
  return listed.size > 0 && summary.every((id) => listed.has(id));
}

const known = (list: List, complete: boolean) =>
  list && (complete || list.length > 0) ? once(list) : undefined;

const whole = (list: List, complete: boolean) => (list && complete ? true : undefined);

/**
 * The language fields of a game, from the platform's summary, the languages it comes in with any
 * support, and from a store's lists. Either may be missing, an empty summary or three empty lists say nothing, and a
 * tag the catalog does not name is kept as it is.
 * @since 0.4.0
 */
export function languageValues(
  summary: readonly string[] = [],
  store: ListedLanguages = { complete: false },
): LanguageValues {
  const { interface: texts, audio, subtitles } = store;
  const lists = [texts, audio, subtitles];
  const complete = store.complete && speak(summary, lists);
  const every = lists.every((list) => whole(list, complete));
  const some = [...summary, ...lists.flatMap((list) => list ?? [])];
  return {
    languages: summary.length > 0 || every ? once(some) : undefined,
    interfaceLanguages: known(texts, complete),
    audioLanguages: known(audio, complete),
    subtitleLanguages: known(subtitles, complete),
    interfaceLanguagesComplete: whole(texts, complete),
    audioLanguagesComplete: whole(audio, complete),
    subtitleLanguagesComplete: whole(subtitles, complete),
  };
}

const holds = (field: string): DefinedField => ({
  field,
  operator: "has",
  value: { option: "language" },
});

// Some support, by a summary or a store; for a language no summary speaks for, it may have some.
const SOME: Definition = {
  option: "language",
  cases: Object.fromEntries(ONLY_STORE.map((id) => [id, PASSES])),
  otherwise: holds("game.languages"),
};

// The kind's list, else unknown until that list is complete: its flag is true or unknown, so the
// test of false never passes.
const supports = (list: string): Definition => ({
  match: "any",
  conditions: [
    { ...holds(list), ifUnknown: false },
    all(SOME, { field: `${list}Complete`, operator: "equals", value: false }),
  ],
});

const KINDS = {
  interface: supports("game.interfaceLanguages"),
  subtitles: supports("game.subtitleLanguages"),
  audio: supports("game.audioLanguages"),
};

const whenOn = (option: string, then: Definition, otherwise: Definition): Definition => ({
  option,
  cases: { true: then },
  otherwise,
});

const eachOn = (off: Definition) =>
  Object.entries(KINDS).map(([kind, supported]) => whenOn(kind, supported, off));

// With the three kinds on, some support is one of them, whichever it is.
const EVERY_KIND = Object.keys(KINDS).reduce<Definition>(
  (then, kind) => whenOn(kind, then, FAILS),
  holds("game.languages"),
);

// No value is in the empty table, so the type cannot be read, and neither it nor its negation
// passes a game: a condition that failed would pass every game once negated.
const UNREADABLE: Definition = {
  ...holds("game.languages"),
  value: { option: "language", map: {} },
};
const NAMED: Definition = {
  option: "language",
  cases: Object.fromEntries(LANGUAGES.map((id) => [id, PASSES])),
  otherwise: UNREADABLE,
};
const ANY_KIND = Object.keys(KINDS).reduce<Definition>(
  (otherwise, kind) => whenOn(kind, PASSES, otherwise),
  UNREADABLE,
);

export const FILTERS = {
  gameLanguage: {
    condition: all(NAMED, ANY_KIND, {
      option: "match",
      cases: { all: all(...eachOn(PASSES)) },
      otherwise: { match: "any", conditions: [...eachOn(FAILS), EVERY_KIND] },
    }),
    joined: true,
  },
} satisfies Readonly<Record<string, FilterDefinition>>;

const OFF: Pick<StoredOption, "kind" | "values" | "default"> = {
  kind: "choice",
  values: ["true", "false"],
  default: "false",
};

export const OPTIONS = {
  // Without a language, or with every kind off, the type cannot be read and no game passes.
  gameLanguage: [
    { name: "language", kind: "choice", values: LANGUAGES },
    { name: "interface", ...OFF },
    { name: "subtitles", ...OFF },
    { name: "audio", ...OFF },
    { name: "match", kind: "choice", values: ["any", "all"], default: "any" },
  ],
} satisfies Readonly<Record<string, readonly StoredOption[]>>;
