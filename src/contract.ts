// The contract fixture: an invented library with each game's field values, a few games outside it,
// the clock, and filter, sort and source cases with the ids and order the Engine gives with this
// catalog. A consumer runs the cases through its own path to prove it reads the catalog as this
// package does.
import type {
  Clock,
  FieldValue,
  FilterCondition,
  ItemId,
  Ranking,
  Sort,
  Source,
} from "@santojon/resolver";
import fixture from "./contract.json";

/** A game with the values its platform gives, by field id; a field it lacks is unknown. */
export interface ContractGame {
  readonly id: ItemId;
  readonly values: Readonly<Partial<Record<string, FieldValue>>>;
}

/** A stored filter condition and the games it passes, in library order. */
export interface ContractFilterCase {
  readonly name: string;
  readonly condition: FilterCondition;
  readonly ids: readonly ItemId[];
}

/** A sort over the whole library and the order it gives. */
export interface ContractSortCase {
  readonly name: string;
  readonly sort: Sort;
  readonly ids: readonly ItemId[];
}

/**
 * A source, in the Engine's shapes, over the library and the games outside it, and the games it
 * gives in order. Each provided source says in its own policy whether it keeps the games outside.
 * @since 0.4.0
 */
export interface ContractSourceCase {
  readonly name: string;
  readonly source: Source;
  /** The request's sort; without one the source keeps its own order. */
  readonly sort?: Sort;
  /** The request's rankings, which the sort names. */
  readonly rankings?: Readonly<Record<string, Ranking>>;
  readonly ids: readonly ItemId[];
}

/**
 * A library of its own, with filter cases over it alone.
 * @since 0.4.0
 */
export interface ContractLibrary {
  /** In library order. */
  readonly games: readonly ContractGame[];
  readonly filters: readonly ContractFilterCase[];
}

/** The fixture's shape: the clock, the games in the library and outside it, and the cases. */
export interface ContractFixture {
  readonly clock: Clock;
  /** In library order. */
  readonly games: readonly ContractGame[];
  readonly filters: readonly ContractFilterCase[];
  readonly sorts: readonly ContractSortCase[];
  /**
   * Games the library does not list, with only what a store gives of them. No filter or sort case
   * holds one.
   * @since 0.4.0
   */
  readonly outside: readonly ContractGame[];
  /**
   * Unions and intersections with their filters, weighted groups and rankings.
   * @since 0.4.0
   */
  readonly sources: readonly ContractSourceCase[];
  /**
   * Games for each date of the seasonal theme: some pass by the words in their names, and those
   * without a name by the rest alone.
   * @since 0.4.0
   */
  readonly seasonal: ContractLibrary;
}

/** The fixture. */
export const CONTRACT: ContractFixture = {
  ...fixture,
  // The JSON's types widen the kinds of a source to any text.
  sources: fixture.sources as readonly ContractSourceCase[],
};
