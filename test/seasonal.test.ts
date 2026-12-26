import { type FilterCondition, resolve, snapshotFrom, validateRequest } from "@santojon/resolver";
import { describe, expect, it } from "vitest";
import { CONTRACT } from "../src/contract";
import { FILTERS, OPTIONS, SCHEMA } from "../src/index";
import { nodes } from "./walk";

// Each date with its words, `*` on the ones that need company.
const WORDS = `
christmas: Christmas, Xmas, Santa, Noel, Natal, Navidad, snowman, boneco de neve, reindeer, rena*
carnival: Carnival, Carnaval, Mardi Gras, samba, frevo, parade*, desfile*, masquerade*
world-cup: World Cup, Copa do Mundo, Mundial*, football, futebol, fútbol, soccer
valentines-day: Valentine, Valentine's, cupid, cupido, love*, amor*, romance*, date*
dia-dos-namorados: namorados, love*, amor*, romance*, couple*, casal*, date*, encontro*
sao-joao: São João, festa junina, quadrilha*, forró, bonfire*, fogueira*, harvest*, colheita*
brazil-independence: Brasil, Brazil, brasileiro, Brazilian, Rio*, Amazônia, Amazon*, sertão
fourth-of-july: Independence Day, Fourth of July, America*, American*, USA*, fireworks*, fogos*
halloween: Halloween, pumpkin, abóbora, witch, bruxa, ghost*, fantasma*, vampire, zombie, haunted
childrens-day: kids, crianças, niños, toy, brinquedo, juguete, playground*, cartoon*
mothers-day: mother*, mom, mãe, mamá, family*, família*, garden*, jardim*
easter: Easter, Páscoa, Pascua, bunny, coelho, conejo, egg*, ovo*, chocolate*
thanksgiving: Thanksgiving, Ação de Graças, turkey*, peru*, harvest*, colheita*, pie*, torta*, feast*
new-year: New Year, Ano Novo, Año Nuevo, Réveillon, countdown*, contagem*, fireworks*, fogos*
lunar-new-year: Lunar New Year, Chinese New Year, Ano Novo Chinês, Tết, Seollal, dragon*, dragão*, lantern*, lanterna*
golden-week: Golden Week, Japan, Japão, samurai, ninja, Tokyo, Kyoto, carp*, koi*
anniversary: birthday, aniversário, cumpleaños, party*, festa*, cake*, bolo*
fathers-day: father*, dad, pai*, papá, family*, família*, fishing, pesca, grill*, churrasco
gamer-day: arcade, retro, pixel, 8-bit, 16-bit, classic*, clássico*
dia-de-muertos: Día de Muertos, Day of the Dead, Dia dos Mortos, calavera, skull*, caveira*, Mexico*, México*, mariachi
diwali: Diwali, Deepavali, India*, Índia*, festival of lights, festival das luzes, lamp*, lâmpada*, rangoli
eid-al-fitr: Eid, Ramadan, Ramadã, Ramadán, lantern*, lanterna*, crescent*, crescente*, desert*, deserto*
hanami: sakura, cherry blossom, flor de cerejeira, spring*, primavera*, Japan*, Japão*, garden*, jardim*
winter-sale:
spring-sale:
summer-sale:
autumn-sale:
next-fest:
desktop-companion: companion*, desktop pet, mascot*, mascote*, mascota*, idle*
shop-keeper: shopkeeper, shop*, loja*, tienda*, merchant, mercador, mercader
sheep: sheep, ovelha, oveja, lamb
couch-co-op: couch, co-op*
rhythm: rhythm, ritmo, music*, música*, dance*, dança*
dinos-vs-robots: dinosaur, dino, dinossauro, dinosaurio, robot, robô, mech
racing: racing, race, corrida, carrera, rally, kart
witch: witch, bruxa, bruja, witchcraft, coven
fighting: fighting, fighter, luta*, lucha*, karate, boxing, boxe
real-time-strategy: real-time strategy, RTS, estratégia*, estrategia*
mountaineering: mountain*, montanha*, montaña*, climb, climbing, escalada, summit*
`
  .trim()
  .split("\n")
  .map((line) => line.split(/: ?/))
  .map(([theme = "", words = ""]) => ({ theme, words: words.split(", ").filter(Boolean) }));

// Each date's store tags, by the names the English store gives their ids.
const TAGS = `
christmas: Snow, Cozy
carnival: Party, Music, Rhythm
world-cup: Football (Soccer), Sports
valentines-day: Romance
dia-dos-namorados: Romance
sao-joao: Party, Farming Sim
fourth-of-july: Open World, Driving
halloween: Horror, Psychological Horror, Atmospheric
childrens-day: Family Friendly, Cute
mothers-day: Family Friendly
easter: Collectathon, Exploration, Cute
thanksgiving: Cooking, Farming Sim, Cozy
lunar-new-year: Party
golden-week: RPG, Open World, Story Rich
anniversary: Party
fathers-day: Family Friendly
diwali: Colorful, Relaxing, Puzzle
eid-al-fitr: Family Friendly
hanami: Relaxing, Nature, Beautiful
desktop-companion: Idler
shop-keeper: Shop Keeper, Management
rhythm: Rhythm, Music
dinos-vs-robots: Dinosaurs, Robots, Mechs
racing: Racing
witch: Magic
fighting: Fighting
real-time-strategy: RTS
`;
const TAG_IDS = `
4166 Atmospheric, 5411 Beautiful, 5652 Collectathon, 4305 Colorful, 3920 Cooking, 97376 Cozy,
4726 Cute, 5160 Dinosaurs, 1644 Driving, 3834 Exploration, 5350 Family Friendly, 87918 Farming Sim,
1743 Fighting, 1254546 Football (Soccer), 1667 Horror, 615955 Idler, 4057 Magic, 12472 Management,
4821 Mechs, 1621 Music, 30358 Nature, 1695 Open World, 7108 Party, 1721 Psychological Horror,
1664 Puzzle, 122 RPG, 1676 RTS, 699 Racing, 1654 Relaxing, 1752 Rhythm, 5752 Robots, 4947 Romance,
91114 Shop Keeper, 9803 Snow, 701 Sports, 1742 Story Rich
`
  .trim()
  .split(/,\s+/)
  .map((entry) => ({ id: entry.split(" ")[0] ?? "", name: entry.replace(/^\d+ /, "") }));

const plain = (word: string) => word.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const bare = (word: string) => word.replace("*", "");
const weak = (words: readonly string[]) => words.filter((w) => w.endsWith("*")).map(bare);

type Values = Record<string, string | number | readonly string[]>;

const seasonal = (options: Record<string, unknown>, negate = false): FilterCondition => ({
  filter: "seasonalTheme",
  options,
  negate,
});

const requestOf = (condition: FilterCondition) => ({
  source: { kind: "filter" as const, condition },
  limit: 100_000,
  viewId: "seasonal",
  seed: 1,
  clock: CONTRACT.clock,
  definitions: { filters: FILTERS },
});

// The positions of the games that pass.
function passing(games: readonly Values[], condition: FilterCondition): readonly number[] {
  const { snapshot } = snapshotFrom(
    games.map((values, id) => ({ id, ...values })),
    SCHEMA,
  );
  return snapshot ? resolve(requestOf(condition), snapshot).ids : expect.unreachable();
}

// The names a date passes by its words alone, with nothing else known of the games.
function named(theme: string, names: readonly string[], more: Values = {}): string[] {
  const games = names.map((name) => ({ "game.name": name, ...more }));
  return passing(games, seasonal({ theme, tags: false })).map((i) => names[i] ?? "");
}

describe("the words of a date", () => {
  it("pass a name that holds a firm one, in any case and with or without its marks", () => {
    for (const { theme, words } of WORDS) {
      const firm = words.filter((w) => !w.endsWith("*"));
      const names = firm.flatMap((w) => [w, w.toUpperCase(), plain(w), w.normalize("NFD")]);
      const inside = names.map((name) => `The 2nd ${name}: a tale`);
      expect(named(theme, inside), theme).toEqual(inside);
    }
  });

  it("need a second one beside a word that says little", () => {
    for (const { theme, words } of WORDS) {
      const alone = weak(words).flatMap((w) => [w, `${w} ${w}`, `${plain(w)} ${w}`]);
      expect(named(theme, alone), theme).toEqual([]);
      const pairs = weak(words)
        .flatMap((a) => weak(words).map((b) => [a, b] as const))
        .filter(([a, b]) => plain(a) !== plain(b))
        .map(([a, b]) => `${a} ${b}`);
      expect(named(theme, pairs), theme).toEqual(pairs);
    }
  });

  it("count two spellings of one word once", () => {
    expect(named("dia-de-muertos", ["mexico", "méxico", "mexico méxico", "mexico skull"])).toEqual([
      "mexico skull",
    ]);
    expect(named("diwali", ["india", "índia", "índia india", "índia lamp"])).toEqual([
      "índia lamp",
    ]);
    expect(named("real-time-strategy", ["estrategia", "estratégia", "estratégia rts"])).toEqual([
      "estratégia rts",
    ]);
    // Each word that says little is a condition of its own, so no two may read the same.
    const groups = nodes(FILTERS.seasonalTheme).filter((node) => node.match === "weighted");
    const patterns = groups.map((g) =>
      nodes(g.conditions)
        .filter((c) => c.operator === "matches")
        .map((c) => c.value),
    );
    expect(patterns.filter((p) => new Set(p).size < p.length)).toEqual([]);
  });

  it("take the rest beside a word that says little, whether or not the rest counts alone", () => {
    const local = { "game.playModes": ["local_coop"] };
    expect(named("valentines-day", ["love", "gloves"], local)).toEqual(["love"]);
    expect(named("brazil-independence", ["rio"], local)).toEqual([]);
  });

  it("are whole words, whatever letters or marks touch them", () => {
    const inside = ["natalie", "prenatal", "natal2", "natalé", "natale\u0301", "énatal", "natalя"];
    expect(named("christmas", inside)).toEqual([]);
    const beside = [
      "natal",
      "(natal)",
      "natal's",
      "natal-2",
      "natal_2",
      "聖natal夜",
      "natál",
      "nata\u0301l",
    ];
    expect(named("christmas", beside)).toEqual(beside);
    expect(named("christmas", ["boneco  de neve", "bonecodeneve"])).toEqual(["boneco  de neve"]);
  });
});

describe("the store tags of a date", () => {
  it("pass a game by the id of one of them, whatever the language of the names", () => {
    const dates = TAGS.trim().split("\n");
    const games = TAG_IDS.map(({ id }) => ({ "game.storeTags": ["Outro nome", id] }));
    const given = WORDS.map(({ theme }) => {
      const passed = passing(games, seasonal({ theme, words: false }));
      return `${theme}: ${passed.map((i) => TAG_IDS[i]?.name).join(", ")}`;
    });
    const sorted = (line: string) => line.replace(/: (.*)$/, (_, t) => `: ${t.split(", ").sort()}`);
    expect(given.filter((line) => !line.endsWith(": ")).map(sorted)).toEqual(dates.map(sorted));
  });

  it("do not pass a game by a tag's name", () => {
    const games = TAG_IDS.map(({ name }) => ({ "game.storeTags": [name] }));
    expect(WORDS.flatMap(({ theme }) => passing(games, seasonal({ theme })))).toEqual([]);
  });

  it("count beside a word that says little", () => {
    const romance = { "game.storeTags": ["4947"] };
    expect(named("valentines-day", ["love", "gloves"], romance)).toEqual(["love"]);
  });
});

describe("the date", () => {
  it("is one of the table's, in its order", () => {
    expect(OPTIONS.seasonalTheme?.[0]?.values).toEqual(WORDS.map(({ theme }) => theme));
    expect(WORDS.length).toBe(39);
  });

  it("passes no game when it is missing, unknown or a name for today's", () => {
    const game = { "game.name": "natal", "game.playtime": 60, "game.discount": 50 };
    for (const theme of [undefined, "none", "current", "themed-fest", "", 1]) {
      expect(passing([game], seasonal({ theme }))).toEqual([]);
      expect(passing([game], seasonal({ theme }, true))).toEqual([0]);
    }
  });

  it("passes no game of which nothing is known, and passes it negated", () => {
    for (const { theme } of WORDS) {
      expect(passing([{}], seasonal({ theme })), theme).toEqual([]);
      expect(passing([{}], seasonal({ theme }, true)), theme).toEqual([0]);
    }
  });
});

describe("the two parts", () => {
  const games: Values[] = [{ "game.name": "natal, a retro tale" }, { "game.playtime": 60 }];

  it("count unless a stored flag, or its text, turns them off", () => {
    const theme = "gamer-day";
    expect(passing(games, seasonal({ theme }))).toEqual([0, 1]);
    for (const off of [false, "false"]) {
      expect(passing(games, seasonal({ theme, words: off }))).toEqual([1]);
      expect(passing(games, seasonal({ theme, tags: off }))).toEqual([0]);
      expect(passing(games, seasonal({ theme, words: off, tags: off }))).toEqual([]);
    }
    expect(passing(games, seasonal({ theme, words: true, tags: "true" }))).toEqual([0, 1]);
  });

  it("read as a request without a finding", () => {
    const found = WORDS.flatMap(({ theme }) =>
      validateRequest(requestOf(seasonal({ theme })), SCHEMA),
    );
    expect(found).toEqual([]);
  });
});
