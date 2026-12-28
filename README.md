# @open-gaming-tools/game-criteria

[![CI](https://github.com/open-gaming-tools/game-criteria/actions/workflows/ci.yml/badge.svg)](https://github.com/open-gaming-tools/game-criteria/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@open-gaming-tools/game-criteria?logo=npm&color=cb3837)](https://www.npmjs.com/package/@open-gaming-tools/game-criteria)

The fields a game has in a player's library, the filter types and sort keys over them, and the
functions that read a platform's raw values as those fields. Two products that show the same
library through stored conditions and sorts read their meaning from this one catalog, so the same
condition over the same games, data and clock gives the same games in the same order in both.

Everything here is data and pure functions in the shapes of
[@santojon/resolver](https://github.com/santojon/resolver), the engine that evaluates and sorts.
The package reads no storage, network or clock, keeps no state and registers nothing.

- **Fields:** 66 fields under `game.`, each with its type, unit, uses (`filter`, `sort`), family and
  whether it depends on the account, in the order a product lists them. `SCHEMA` gives their types
  as the engine's schema, for building snapshots, validating requests and finding what one reads.
- **Filter types and sort keys:** 53 filter types and 21 sort keys, as definitions an engine
  request takes as they are.
- **Options:** for each filter type, the stored options its definition reads, with their kind,
  values, unit, bounds and default. Texts and controls belong to each product's editor.
- **Normalizations:** times, sizes, kinds, ratings, display statuses, store categories, languages,
  friends' activity and prices, from a platform's raw values to a field's value or unknown.
- **Contract fixture:** `@open-gaming-tools/game-criteria/contract`, an invented library with
  filter, sort and source cases and the ids the engine gives for each, so a product can check it
  reads the catalog as this package does. The source cases join, filter and rank the library's games
  and a few outside it, which hold only what a store gives. The dates of `seasonalTheme` have a
  library of their own.

## Install

```bash
pnpm add @open-gaming-tools/game-criteria @santojon/resolver
```

The engine is a peer dependency: the definitions are written in its types. The package has no
runtime dependencies and ships ESM and CJS builds, each with its type declarations.

## Quick start

```ts
import { resolve, snapshotFrom } from "@santojon/resolver";
import { FILTERS, knownTime, SCHEMA, SORTS } from "@open-gaming-tools/game-criteria";

// Four games as a platform lists them; a last-played time of 0 means never.
const games = [
  { id: 10, installed: true, lastPlayed: Date.parse("2026-03-02T20:00:00Z"), playtime: 600 },
  { id: 20, installed: true, lastPlayed: Date.parse("2026-11-28T21:00:00Z"), playtime: 90 },
  { id: 30, installed: true, lastPlayed: 0, playtime: 0 },
  { id: 40, installed: false, lastPlayed: Date.parse("2025-07-14T18:00:00Z"), playtime: 1200 },
];

// A field without a value gets no cell, so it reads as not known.
const { snapshot, diagnostics } = snapshotFrom(
  games.map((game) => ({
    id: game.id,
    "game.installed": game.installed,
    "game.lastPlayed": knownTime(game.lastPlayed),
    "game.playtime": game.playtime,
  })),
  SCHEMA,
);
if (!snapshot) throw new Error(JSON.stringify(diagnostics));

// Installed games not played for a month, the most played first.
const result = resolve(
  {
    source: {
      kind: "filter",
      condition: {
        match: "all",
        conditions: [{ filter: "installed" }, { filter: "neglected", options: { days: 30 } }],
      },
    },
    sort: { keys: "playtime" },
    limit: 20,
    viewId: "backlog",
    seed: 1,
    clock: { now: Date.parse("2026-12-01T12:00:00Z"), offsetMinutes: 0 },
    definitions: { filters: FILTERS, sorts: SORTS },
  },
  snapshot,
);

result.ids; // [10]: 20 was played this week, 40 is not installed, and 30 was never played
```

Game 30 has no last-played time, so `neglected` does not pass it: a definition says what a value
not known reads as, and `OPTIONS.neglected` says the `days` it reads and their default.

`seasonalTheme` passes the games that fit a date of the year, by the words in their names and by
what else is known of them. Its `theme` names the date: a product that offers today's puts that
date's id there before it resolves.

`gameLanguage` passes the games that come in a language, by their interface, subtitles or audio,
any or all of the ones turned on:

```ts
const dubbed = { filter: "gameLanguage", options: { language: "pt-BR", audio: true } };
```

`languageValues` gives the fields it reads, from the platform's summary of each game's languages, a
store's lists or both. What they do not say is unknown, so the game passes neither the condition nor
its negation. `language` is one of the tags in `OPTIONS.gameLanguage`: a product that offers the
platform's own language puts its tag there before it resolves.

## Versions

Products store the catalog's ids: field ids, filter types, sort keys, option names and the option
values a definition names. Renaming or removing one, or changing what a definition passes or how a
key orders for any input, is a breaking change, which raises the minor version before 1.0 and the
major after it. Adding a field, an id or metadata is not. `VERSION` gives the version a product
runs, for its diagnostics.

## Development

```bash
pnpm install
pnpm check        # format, types (the source compiles without DOM or Node types), lint, tests
pnpm build
pnpm check:pack   # package lint, type resolution, the built files and the packed package
```

Contributing, releases and security reports follow the organization's
[defaults](https://github.com/open-gaming-tools/.github).

## License

MIT. See [PROVENANCE.md](PROVENANCE.md) for where the code comes from.
