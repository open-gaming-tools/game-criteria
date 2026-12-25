// The dates of the year and the store's festivals, in the order an editor lists them. A date's
// words are those a game's name may hold, and `*` marks one that says little by itself; its rest
// is what else makes a game fit, any of it.
import type { DefinedField, Definition } from "@santojon/resolver";
import { all, DAY } from "./conditions";

export interface SeasonalDate {
  readonly words?: string;
  readonly rest?: readonly Definition[];
}

const known = (field: string, operator: DefinedField["operator"], value: DefinedField["value"]) =>
  ({ field, operator, value, ifUnknown: false }) satisfies DefinedField;
const playable = (...modes: string[]) => known("game.playModes", "hasAnyOf", modes);

const PLAYED = known("game.playtime", "greaterThan", 0);
const UNFINISHED = known("game.achievementPercent", "lessThan", 100);
const SALE: SeasonalDate = { rest: [known("game.discount", "between", [1, 99])] };

export const DATES: Readonly<Record<string, SeasonalDate>> = {
  christmas: {
    words: "Christmas, Xmas, Santa, Noel, Natal, Navidad, snowman, boneco de neve, reindeer, rena*",
  },
  carnival: {
    words: "Carnival, Carnaval, Mardi Gras, samba, frevo, parade*, desfile*, masquerade*",
    rest: [playable("local")],
  },
  "world-cup": {
    words: "World Cup, Copa do Mundo, Mundial*, football, futebol, fútbol, soccer",
  },
  "valentines-day": {
    words: "Valentine, Valentine's, cupid, cupido, love*, amor*, romance*, date*",
    rest: [playable("coop", "local_coop")],
  },
  "dia-dos-namorados": {
    words: "namorados, love*, amor*, romance*, couple*, casal*, date*, encontro*",
    rest: [playable("coop", "local_coop")],
  },
  "sao-joao": {
    words: "São João, festa junina, quadrilha*, forró, bonfire*, fogueira*, harvest*, colheita*",
    rest: [playable("local_coop")],
  },
  "brazil-independence": {
    words: "Brasil, Brazil, brasileiro, Brazilian, Rio*, Amazônia, Amazon*, sertão",
  },
  "fourth-of-july": {
    words: "Independence Day, Fourth of July, America*, American*, USA*, fireworks*, fogos*",
  },
  halloween: {
    words: "Halloween, pumpkin, abóbora, witch, bruxa, ghost*, fantasma*, vampire, zombie, haunted",
  },
  "childrens-day": {
    words: "kids, crianças, niños, toy, brinquedo, juguete, playground*, cartoon*",
  },
  "mothers-day": {
    words: "mother*, mom, mãe, mamá, family*, família*, garden*, jardim*",
    rest: [playable("local_coop")],
  },
  easter: {
    words: "Easter, Páscoa, Pascua, bunny, coelho, conejo, egg*, ovo*, chocolate*",
  },
  thanksgiving: {
    words:
      "Thanksgiving, Ação de Graças, turkey*, peru*, harvest*, colheita*, pie*, torta*, feast*",
  },
  "new-year": {
    words: "New Year, Ano Novo, Año Nuevo, Réveillon, countdown*, contagem*, fireworks*, fogos*",
    rest: [all(PLAYED, UNFINISHED)],
  },
  "lunar-new-year": {
    words:
      "Lunar New Year, Chinese New Year, Ano Novo Chinês, Tết, Seollal, dragon*, dragão*, lantern*, lanterna*",
    rest: [playable("local_coop")],
  },
  "golden-week": {
    words: "Golden Week, Japan, Japão, samurai, ninja, Tokyo, Kyoto, carp*, koi*",
  },
  anniversary: {
    words: "birthday, aniversário, cumpleaños, party*, festa*, cake*, bolo*",
    rest: [playable("local")],
  },
  "fathers-day": {
    words: "father*, dad, pai*, papá, family*, família*, fishing, pesca, grill*, churrasco",
    rest: [playable("local_coop")],
  },
  "gamer-day": {
    words: "arcade, retro, pixel, 8-bit, 16-bit, classic*, clássico*",
    rest: [PLAYED],
  },
  "dia-de-muertos": {
    words:
      "Día de Muertos, Day of the Dead, Dia dos Mortos, calavera, skull*, caveira*, Mexico*, México*, mariachi",
    rest: [known("game.lastPlayed", "lessThan", { secondsAgo: 180 * DAY })],
  },
  diwali: {
    words:
      "Diwali, Deepavali, India*, Índia*, festival of lights, festival das luzes, lamp*, lâmpada*, rangoli",
  },
  "eid-al-fitr": {
    words:
      "Eid, Ramadan, Ramadã, Ramadán, lantern*, lanterna*, crescent*, crescente*, desert*, deserto*",
    rest: [playable("local_coop")],
  },
  hanami: {
    words:
      "sakura, cherry blossom, flor de cerejeira, spring*, primavera*, Japan*, Japão*, garden*, jardim*",
  },
  "winter-sale": SALE,
  "spring-sale": SALE,
  "summer-sale": SALE,
  "autumn-sale": SALE,
  "next-fest": { rest: [known("game.kind", "isAnyOf", ["demo"])] },
  "desktop-companion": {
    words: "companion*, desktop pet, mascot*, mascote*, mascota*, idle*",
  },
  "shop-keeper": {
    words: "shopkeeper, shop*, loja*, tienda*, merchant, mercador, mercader",
  },
  sheep: { words: "sheep, ovelha, oveja, lamb" },
  "couch-co-op": { words: "couch, co-op*", rest: [playable("local_coop")] },
  rhythm: {
    words: "rhythm, ritmo, music*, música*, dance*, dança*",
  },
  "dinos-vs-robots": {
    words: "dinosaur, dino, dinossauro, dinosaurio, robot, robô, mech",
  },
  racing: {
    words: "racing, race, corrida, carrera, rally, kart",
  },
  witch: {
    words: "witch, bruxa, bruja, witchcraft, coven",
  },
  fighting: {
    words: "fighting, fighter, luta*, lucha*, karate, boxing, boxe",
  },
  "real-time-strategy": {
    words: "real-time strategy, RTS, estratégia*, estrategia*",
  },
  mountaineering: {
    words: "mountain*, montanha*, montaña*, climb, climbing, escalada, summit*",
  },
};
