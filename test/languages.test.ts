import { type FilterCondition, resolve, snapshotFrom } from "@santojon/resolver";
import { describe, expect, it } from "vitest";
import {
  FILTERS,
  type LanguageValues,
  languageValues,
  type ListedLanguages,
  OPTIONS,
  PLATFORM_LANGUAGES,
  SCHEMA,
} from "../src/index";

type Truth = boolean | undefined;
const TRUTHS: readonly Truth[] = [true, false, undefined];
const KINDS = ["interface", "subtitles", "audio"] as const;
type Kind = (typeof KINDS)[number];

// A list that has the language, one that leaves it out, or none.
const listFor = (language: string, truth: Truth) =>
  truth === undefined ? undefined : ["en", ...(truth ? [language] : [])];

const listsFor = (language: string, [texts, subtitles, audio]: readonly Truth[]) => ({
  interface: listFor(language, texts),
  subtitles: listFor(language, subtitles),
  audio: listFor(language, audio),
});

const triples = TRUTHS.flatMap((a) => TRUTHS.flatMap((b) => TRUTHS.map((c) => [a, b, c])));
const subsets = triples.filter((t) => !t.includes(undefined) && t.includes(true));
const kindsOn = subsets.map((on) => KINDS.filter((_, i) => on[i]));

const flags = (kinds: readonly Kind[]) => Object.fromEntries(kinds.map((kind) => [kind, true]));

function asked(options: Record<string, unknown>, games: readonly LanguageValues[]) {
  const records = games.map((values, id) => ({
    id,
    ...Object.fromEntries(Object.entries(values).map(([name, v]) => [`game.${name}`, v])),
  }));
  const { snapshot } = snapshotFrom(records, SCHEMA);
  const run = (condition: FilterCondition) =>
    resolve(
      {
        source: { kind: "filter", condition },
        limit: 1_000,
        viewId: "languages",
        seed: 1,
        clock: { now: 0, offsetMinutes: 0 },
        definitions: { filters: FILTERS },
      },
      snapshot ?? expect.unreachable(),
    );
  const condition = { filter: "gameLanguage", options };
  return { given: run(condition), negated: run({ ...condition, negate: true }) };
}

// Each game's answer: true when it passes, false when its negation does, else unknown.
function answers(options: Record<string, unknown>, games: readonly LanguageValues[]): Truth[] {
  const { given, negated } = asked(options, games);
  const failed = (id: number) => (negated.ids.includes(id) ? false : undefined);
  return games.map((_, id) => (given.ids.includes(id) ? true : failed(id)));
}

function joined(match: string, truths: readonly Truth[]): Truth {
  const decisive = match === "any";
  if (truths.includes(decisive)) return decisive;
  return truths.includes(undefined) ? undefined : !decisive;
}

const matched = (match: string, kinds: readonly Kind[], states: readonly Truth[]) =>
  joined(
    match,
    kinds.map((kind) => states[KINDS.indexOf(kind)]),
  );

describe("the language of a game", () => {
  it.each(["pt-BR", "id", "ca"])("joins what a store says of each kind for %s", (language) => {
    const games = triples.map((states) =>
      languageValues(undefined, { complete: true, ...listsFor(language, states) }),
    );
    for (const match of ["any", "all"]) {
      for (const kinds of kindsOn) {
        const expected = triples.map((states) => matched(match, kinds, states));
        const options = { language, match, ...flags(kinds) };
        expect(answers(options, games), `${match} ${kinds}`).toEqual(expected);
      }
    }
  });

  it("reads some support from the summary, and which kind it is as unknown", () => {
    const games = [languageValues(["en", "pt-BR"]), languageValues(["en", "pt-PT"])];
    const answer = (options: object) => answers({ language: "pt-BR", ...options }, games);
    expect(answer(flags(KINDS))).toEqual([true, false]);
    expect(answer({ ...flags(KINDS), match: "all" })).toEqual([undefined, false]);
    expect(answer({ subtitles: true, audio: true })).toEqual([undefined, false]);
    expect(answer({ interface: true })).toEqual([undefined, false]);
  });

  it("takes no answer from a summary for a language it does not speak for", () => {
    const games = [languageValues(["en"]), languageValues(["en", "id"])];
    expect(answers({ language: "ca", ...flags(KINDS) }, games)).toEqual([undefined, undefined]);
    expect(answers({ language: "id", ...flags(KINDS) }, games)).toEqual([undefined, true]);
  });

  it("counts what lists not complete hold, and nothing they leave out", () => {
    const store = { complete: false, interface: ["pt-BR", "und-x-new"], audio: [], subtitles: [] };
    const games = [languageValues(undefined, store), languageValues(["en"], store)];
    expect(answers({ language: "pt-BR", interface: true }, games)).toEqual([true, true]);
    expect(answers({ language: "pt-BR", audio: true }, games)).toEqual([undefined, undefined]);
    expect(answers({ language: "ja", audio: true }, games)).toEqual([undefined, false]);
    expect(games[0]).toEqual({ interfaceLanguages: ["pt-BR", "und-x-new"] });
  });

  it("knows nothing of a game without a summary or a list, negated or not", () => {
    const games = [{}, languageValues(undefined), languageValues([], undefined)];
    const nothing = [undefined, undefined, undefined];
    expect(answers({ language: "en", ...flags(KINDS) }, games)).toEqual(nothing);
    expect(answers({ language: "en", audio: true }, games)).toEqual(nothing);
  });

  it("gives no game, negated or not, for a language not named or no kind", () => {
    const games = [languageValues(["en"]), languageValues(["pt-BR"])];
    const unreadable = [
      {},
      { language: "pt-BR" },
      { language: "pt-BR", audio: false, subtitles: "false" },
      { audio: true },
      { language: "", audio: true },
      { language: "current", audio: true },
      { language: "pt", ...flags(KINDS) },
      { language: "ca-XX", ...flags(KINDS), match: "all" },
    ];
    for (const options of unreadable) {
      const { given, negated } = asked(options, games);
      expect([given.ids, given.state, negated.ids, negated.state]).toEqual([
        [],
        "absent",
        [],
        "absent",
      ]);
    }
  });

  it("names each language once, those a summary speaks for first", () => {
    const named = OPTIONS.gameLanguage?.[0]?.values ?? [];
    expect(new Set(named).size).toBe(named.length);
    expect(named.slice(0, PLATFORM_LANGUAGES.length)).toEqual(PLATFORM_LANGUAGES);
    expect(named.map((id) => new Intl.Locale(id).toString())).toEqual(named);
    expect(named).toEqual(expect.arrayContaining(["pt-BR", "pt-PT", "es", "es-419", "zh-CN"]));
  });
});

describe("the language values", () => {
  const store: ListedLanguages = {
    complete: true,
    interface: ["en", "pt-BR"],
    audio: ["en"],
    subtitles: ["en", "pt-BR", "pt-BR"],
  };

  it("give the store's lists, and every language in them once", () => {
    expect(languageValues(undefined, store)).toEqual({
      languages: ["en", "pt-BR"],
      interfaceLanguages: ["en", "pt-BR"],
      audioLanguages: ["en"],
      subtitleLanguages: ["en", "pt-BR"],
      interfaceLanguagesComplete: true,
      audioLanguagesComplete: true,
      subtitleLanguagesComplete: true,
    });
  });

  it("do not count as complete the lists that lack a language of the summary", () => {
    const values = languageValues(["en", "ja"], store);
    expect(values.languages).toEqual(["en", "ja", "pt-BR"]);
    expect(values.subtitleLanguages).toEqual(["en", "pt-BR"]);
    expect(values.subtitleLanguagesComplete).toBeUndefined();
    expect(answers({ language: "ja", audio: true }, [values])).toEqual([undefined]);
  });

  it("say nothing from three empty lists, kept as JSON or not", () => {
    const empty = { at: 1, complete: true, interface: [], audio: [], subtitles: [] };
    const games = [empty, JSON.parse(JSON.stringify(empty))].map((s) => languageValues([], s));
    expect(games).toEqual([{}, {}]);
    expect(answers({ language: "pt-BR", audio: true }, games)).toEqual([undefined, undefined]);
    expect(answers({ language: "pt-BR", ...flags(KINDS) }, games)).toEqual([undefined, undefined]);
    expect(languageValues(["en"], empty)).toEqual({ languages: ["en"] });
  });

  it("leave a kind the store says nothing of unknown", () => {
    const values = languageValues(undefined, { complete: true, audio: [] });
    expect(values).toEqual({ audioLanguages: [], audioLanguagesComplete: true });
  });

  it("keep a tag the catalog does not name", () => {
    const summary = ["en", "und-x-steam-40"];
    expect(languageValues(summary).languages).toEqual(summary);
  });
});
