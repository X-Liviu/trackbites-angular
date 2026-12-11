import { NutritionFacts } from '../../../domain/nutrition';

/*
 * The API sends a nested tree: week → day → meal → food. Here it is stored flat instead:
 * one map per level, keyed by id, and the levels point to each other by id. Any item is then
 * one lookup away, and a change does not have to copy every level above it.
 */

export interface Week {
  id: string;
  year: number;
  numberWeek: number;
  dayIds: string[];
}

export interface Day {
  id: string;
  weekId: string;
  name: string;
  mealIds: string[];
}

export interface Meal {
  id: string;
  dayId: string;
  name: string;
  /** Marked by the user as a cheat meal. */
  cheat: boolean;
  foodIds: string[];
}

interface LoggedFoodBase {
  id: string;
  mealId: string;
  name: string;
  grams: number;
}

/** A food picked from the catalog: its kcal and macros depend on the grams. */
export interface CatalogEntry extends LoggedFoodBase {
  kind: 'catalog';
  catalogFoodId: string;
  /** Copy of the facts sent with the week, used until the catalog has loaded. */
  facts: NutritionFacts;
}

/** A food typed by hand: only its total kcal is known. */
export interface CustomEntry extends LoggedFoodBase {
  kind: 'custom';
  kcal: number;
}

/**
 * A logged food is one kind or the other, and `kind` tells which. After checking it,
 * TypeScript only allows the fields of that kind.
 */
export type LoggedFood = CatalogEntry | CustomEntry;

/** The whole tracker: one map per level, from id to item. */
export interface TrackerState {
  weeks: Readonly<Record<string, Week>>;
  days: Readonly<Record<string, Day>>;
  meals: Readonly<Record<string, Meal>>;
  foods: Readonly<Record<string, LoggedFood>>;
}

export const EMPTY_STATE: TrackerState = { weeks: {}, days: {}, meals: {}, foods: {} };

/** A food the user wants to add to a meal. It has no id yet: the API creates it. */
export type NewFood =
  | { kind: 'catalog'; catalogFoodId: string; name: string; grams: number }
  | { kind: 'custom'; name: string; grams: number; kcal: number };
