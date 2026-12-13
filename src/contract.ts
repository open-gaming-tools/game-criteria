// The contract fixture: an invented library with each game's field values, the clock, and filter
// and sort cases with the ids and order the Engine gives with this catalog. A consumer runs the
// cases through its own path to prove it reads the catalog as this package does.
import type { Clock, FieldValue, FilterCondition, ItemId, Sort } from "@santojon/resolver";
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

/** The fixture's shape: the clock, the games, and the filter and sort cases. */
export interface ContractFixture {
  readonly clock: Clock;
  /** In library order. */
  readonly games: readonly ContractGame[];
  readonly filters: readonly ContractFilterCase[];
  readonly sorts: readonly ContractSortCase[];
}

/** The fixture. */
export const CONTRACT: ContractFixture = fixture;
