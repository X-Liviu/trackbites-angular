import { NutritionFacts } from '../../../domain/nutrition';

/** A food saved in the user's personal catalog ("My foods"). */
export interface CatalogFood {
  id: string;
  name: string;
  nutritionFacts: NutritionFacts;
}

/** Alphabetical order that ignores case and accents, so "apple" and "Apple" sit together. */
export function byName(a: CatalogFood, b: CatalogFood): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}
