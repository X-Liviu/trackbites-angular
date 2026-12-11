import { weekdayIndex } from '../../../domain/iso-week';
import { addTotals, Totals, totalsForPortion, ZERO_TOTALS } from '../../../domain/nutrition';
import { CatalogFood } from '../../catalog/data/catalog.models';
import { Day, LoggedFood, TrackerState } from './tracker.models';

/** Calories and macros of every item, by id. */
export interface TrackerTotals {
  foods: ReadonlyMap<string, Totals>;
  meals: ReadonlyMap<string, Totals>;
  days: ReadonlyMap<string, Totals>;
  weeks: ReadonlyMap<string, Totals>;
}

/** The user's catalog by food id, or null while it has not loaded. */
type Catalog = ReadonlyMap<string, CatalogFood> | null;

/**
 * Totals of one logged food. They use the values the catalog has now, so editing a catalog food
 * also updates the meals that use it, and deleting it makes them count 0.
 */
export function foodTotals(food: LoggedFood, catalog: Catalog): Totals {
  if (food.kind === 'custom') return { ...ZERO_TOTALS, kcal: food.kcal };
  const facts = catalog ? catalog.get(food.catalogFoodId)?.nutritionFacts : food.facts;
  return facts ? totalsForPortion(facts, food.grams) : ZERO_TOTALS;
}

/** Adds to the running total of an id, which starts at zero. */
function addTo(map: Map<string, Totals>, id: string, totals: Totals): void {
  map.set(id, addTotals(map.get(id) ?? ZERO_TOTALS, totals));
}

/**
 * All the totals, always calculated from the foods and never saved, so they cannot get out of
 * date. A meal or day with nothing in it may have no entry: read it as zero.
 */
export function computeTotals(state: TrackerState, catalog: Catalog): TrackerTotals {
  const foods = new Map<string, Totals>();
  const meals = new Map<string, Totals>();
  const days = new Map<string, Totals>();
  const weeks = new Map<string, Totals>();

  // From the bottom up: foods add up to meals, meals to days and days to weeks.
  for (const food of Object.values(state.foods)) {
    const totals = foodTotals(food, catalog);
    foods.set(food.id, totals);
    addTo(meals, food.mealId, totals);
  }
  for (const meal of Object.values(state.meals)) {
    addTo(days, meal.dayId, meals.get(meal.id) ?? ZERO_TOTALS);
  }
  for (const day of Object.values(state.days)) {
    addTo(weeks, day.weekId, days.get(day.id) ?? ZERO_TOTALS);
  }
  return { foods, meals, days, weeks };
}

/** Sort order for days: Monday to Sunday first, then any other name alphabetically. */
export function compareDays(a: Day, b: Day): number {
  const indexA = weekdayIndex(a.name); // -1 when it is not a weekday
  const indexB = weekdayIndex(b.name);
  if (indexA >= 0 && indexB >= 0) return indexA - indexB;
  if (indexA >= 0) return -1;
  if (indexB >= 0) return 1;
  return a.name.localeCompare(b.name);
}
