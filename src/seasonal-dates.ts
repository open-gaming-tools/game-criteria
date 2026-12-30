// The dates of the year and the store's festivals, in the order an editor lists them. A date's
// words are those a game's name may hold, and `*` marks one that says little by itself; its rest
// is what else makes a game fit, any of it. Firm words have their plurals beside them, less
// those that say something else, as `races` or `mamás`, which reads as `mamas` without marks, and
// those that bring games on other subjects, as `toys` or `rhythms`.
import type { DefinedField, Definition } from "@santojon/resolver";
import { all, DAY } from "./conditions";

export interface SeasonalDate {
  readonly words?: string;
  readonly rest?: readonly Definition[];
}

// The store's tags by id, since a tag's name follows the store's language.
const TAGS = {
  Atmospheric: "4166",
  Beautiful: "5411",
  Collectathon: "5652",
  Colorful: "4305",
  Cooking: "3920",
  Cozy: "97376",
  Cute: "4726",
  Dinosaurs: "5160",
  Driving: "1644",
  Exploration: "3834",
  "Family Friendly": "5350",
  "Farming Sim": "87918",
  Fighting: "1743",
  "Football (Soccer)": "1254546",
  Horror: "1667",
  Idler: "615955",
  Magic: "4057",
  Management: "12472",
  Mechs: "4821",
  Music: "1621",
  Nature: "30358",
  "Open World": "1695",
  Party: "7108",
  "Psychological Horror": "1721",
  Puzzle: "1664",
  RPG: "122",
  RTS: "1676",
  Racing: "699",
  Relaxing: "1654",
  Rhythm: "1752",
  Robots: "5752",
  Romance: "4947",
  "Shop Keeper": "91114",
  Snow: "9803",
  Sports: "701",
  "Story Rich": "1742",
} as const;

const known = (field: string, operator: DefinedField["operator"], value: DefinedField["value"]) =>
  ({ field, operator, value, ifUnknown: false }) satisfies DefinedField;
const playable = (...modes: string[]) => known("game.playModes", "hasAnyOf", modes);

const tagged = (...names: (keyof typeof TAGS)[]) =>
  known(
    "game.storeTags",
    "hasAnyOf",
    names.map((name) => TAGS[name]),
  );

const PLAYED = known("game.playtime", "greaterThan", 0);
const UNFINISHED = known("game.achievementPercent", "lessThan", 100);
const SALE: SeasonalDate = { rest: [known("game.discount", "between", [1, 99])] };

export const DATES: Readonly<Record<string, SeasonalDate>> = {
  christmas: {
    words:
      "Christmas, Xmas, Santa, Santas, Noel, Natal, Natais, Navidad, Navidades, snowman, snowmen, boneco de neve, bonecos de neve, reindeer, rena*",
    rest: [tagged("Snow", "Cozy")],
  },
  carnival: {
    words:
      "Carnival, Carnivals, Carnaval, Carnavais, Carnavales, Mardi Gras, samba, sambas, frevo, frevos, parade*, desfile*, masquerade*",
    rest: [tagged("Party", "Music", "Rhythm"), playable("local")],
  },
  "world-cup": {
    words:
      "World Cup, World Cups, Copa do Mundo, Copas do Mundo, Mundial*, football, futebol, fútbol, soccer",
    rest: [tagged("Football (Soccer)", "Sports")],
  },
  "valentines-day": {
    words:
      "Valentine, Valentines, Valentine's, cupid, cupids, cupido, cupidos, love*, amor*, romance*, date*",
    rest: [tagged("Romance"), playable("coop", "local_coop")],
  },
  "dia-dos-namorados": {
    words: "namorados, love*, amor*, romance*, couple*, casal*, date*, encontro*",
    rest: [tagged("Romance"), playable("coop", "local_coop")],
  },
  "sao-joao": {
    words:
      "São João, festa junina, festas juninas, quadrilha*, forró, forrós, bonfire*, fogueira*, harvest*, colheita*",
    rest: [tagged("Party", "Farming Sim"), playable("local_coop")],
  },
  "brazil-independence": {
    words:
      "Brasil, Brazil, brasileiro, brasileiros, Brazilian, Brazilians, Rio*, Amazônia, Amazon*, sertão, sertões",
  },
  "fourth-of-july": {
    words: "Independence Day, Fourth of July, America*, American*, USA*, fireworks*, fogos*",
    rest: [tagged("Open World", "Driving")],
  },
  halloween: {
    words:
      "Halloween, pumpkin, pumpkins, abóbora, abóboras, witch, witches, bruxa, bruxas, ghost*, fantasma*, vampire, vampires, zombie, zombies, haunted",
    rest: [tagged("Horror", "Psychological Horror", "Atmospheric")],
  },
  "childrens-day": {
    words:
      "kids, crianças, niños, toy, brinquedo, brinquedos, juguete, juguetes, playground*, cartoon*",
    rest: [tagged("Family Friendly", "Cute")],
  },
  "mothers-day": {
    words: "mother*, mom, mãe, mães, mamá, family*, família*, garden*, jardim*",
    rest: [tagged("Family Friendly"), playable("local_coop")],
  },
  easter: {
    words:
      "Easter, Páscoa, Pascua, Pascuas, bunny, bunnies, coelho, coelhos, conejo, conejos, egg*, ovo*, chocolate*",
    rest: [tagged("Collectathon", "Exploration", "Cute")],
  },
  thanksgiving: {
    words:
      "Thanksgiving, Ação de Graças, turkey*, peru*, harvest*, colheita*, pie*, torta*, feast*",
    rest: [tagged("Cooking", "Farming Sim", "Cozy")],
  },
  "new-year": {
    words:
      "New Year, New Years, Ano Novo, Año Nuevo, Réveillon, countdown*, contagem*, fireworks*, fogos*",
    rest: [all(PLAYED, UNFINISHED)],
  },
  "lunar-new-year": {
    words:
      "Lunar New Year, Chinese New Year, Ano Novo Chinês, Tết, Seollal, dragon*, dragão*, lantern*, lanterna*",
    rest: [tagged("Party"), playable("local_coop")],
  },
  "golden-week": {
    words: "Golden Week, Japan, Japão, samurai, samurais, ninja, ninjas, Tokyo, Kyoto, carp*, koi*",
    rest: [tagged("RPG", "Open World", "Story Rich")],
  },
  anniversary: {
    words:
      "birthday, birthdays, aniversário, aniversários, cumpleaños, party*, festa*, cake*, bolo*",
    rest: [tagged("Party"), playable("local")],
  },
  "fathers-day": {
    words:
      "father*, dad, dads, pai*, papá, family*, família*, fishing, pesca, grill*, churrasco, churrascos",
    rest: [tagged("Family Friendly"), playable("local_coop")],
  },
  "gamer-day": {
    words:
      "arcade, arcades, retro, pixel, pixels, píxeles, 8-bit, 8-bits, 16-bit, 16-bits, classic*, clássico*",
    rest: [PLAYED],
  },
  "dia-de-muertos": {
    words:
      "Día de Muertos, Day of the Dead, Dia dos Mortos, calavera, calaveras, skull*, caveira*, Mexico*, México*, mariachi, mariachis",
    rest: [known("game.lastPlayed", "lessThan", { secondsAgo: 180 * DAY })],
  },
  diwali: {
    words:
      "Diwali, Deepavali, India*, Índia*, festival of lights, festival das luzes, lamp*, lâmpada*, rangoli",
    rest: [tagged("Colorful", "Relaxing", "Puzzle")],
  },
  "eid-al-fitr": {
    words:
      "Eid, Ramadan, Ramadã, Ramadán, lantern*, lanterna*, crescent*, crescente*, desert*, deserto*",
    rest: [tagged("Family Friendly"), playable("local_coop")],
  },
  hanami: {
    words:
      "sakura, cherry blossom, cherry blossoms, flor de cerejeira, flores de cerejeira, spring*, primavera*, Japan*, Japão*, garden*, jardim*",
    rest: [tagged("Relaxing", "Nature", "Beautiful")],
  },
  "winter-sale": SALE,
  "spring-sale": SALE,
  "summer-sale": SALE,
  "autumn-sale": SALE,
  "next-fest": { rest: [known("game.kind", "isAnyOf", ["demo"])] },
  "desktop-companion": {
    words: "companion*, desktop pet, desktop pets, mascot*, mascote*, mascota*, idle*",
    rest: [tagged("Idler")],
  },
  "shop-keeper": {
    words:
      "shopkeeper, shopkeepers, shop*, loja*, tienda*, merchant, merchants, mercador, mercadores, mercader, mercaderes",
    rest: [tagged("Shop Keeper", "Management")],
  },
  sheep: { words: "sheep, ovelha, ovelhas, oveja, ovejas, lamb, lambs" },
  "couch-co-op": { words: "couch, couches, co-op*", rest: [playable("local_coop")] },
  rhythm: {
    words: "rhythm, ritmo, ritmos, music*, música*, dance*, dança*",
    rest: [tagged("Rhythm", "Music")],
  },
  "dinos-vs-robots": {
    words:
      "dinosaur, dinosaurs, dino, dinos, dinossauro, dinossauros, dinosaurio, dinosaurios, robot, robots, robô, robôs, mech, mechs",
    rest: [tagged("Dinosaurs", "Robots", "Mechs")],
  },
  racing: {
    words: "racing, race, corrida, corridas, carrera, carreras, rally, rallies, kart, karts",
    rest: [tagged("Racing")],
  },
  witch: {
    words: "witch, witches, bruxa, bruxas, bruja, brujas, witchcraft, coven, covens",
    rest: [tagged("Magic")],
  },
  fighting: {
    words: "fighting, fighter, fighters, luta*, lucha*, karate, boxing, boxe",
    rest: [tagged("Fighting")],
  },
  "real-time-strategy": {
    words: "real-time strategy, RTS, estratégia*, estrategia*",
    rest: [tagged("RTS")],
  },
  mountaineering: {
    words: "mountain*, montanha*, montaña*, climb, climbs, climbing, escalada, escaladas, summit*",
  },
};
