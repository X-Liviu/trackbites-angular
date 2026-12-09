/** Nutrition facts of a catalog food, always per 100 g (same shape as the API). */
export interface NutritionFacts {
  kcal100G: number;
  fatG: number;
  saturatedFatG: number;
  carbsG: number;
  sugarG: number;
  fiberG: number;
  proteinG: number;
  saltG: number;
}

export type NutrientKey = keyof NutritionFacts;

/** Display order of a nutrition label: each "of which" row follows its parent nutrient. */
export const NUTRIENT_FIELDS: readonly { key: NutrientKey; label: string; unit: string }[] = [
  { key: 'kcal100G', label: 'Energy', unit: 'kcal' },
  { key: 'proteinG', label: 'Protein', unit: 'g' },
  { key: 'carbsG', label: 'Carbohydrates', unit: 'g' },
  { key: 'sugarG', label: 'of which sugars', unit: 'g' },
  { key: 'fatG', label: 'Fat', unit: 'g' },
  { key: 'saturatedFatG', label: 'of which saturated', unit: 'g' },
  { key: 'fiberG', label: 'Fiber', unit: 'g' },
  { key: 'saltG', label: 'Salt', unit: 'g' },
];

export const EMPTY_FACTS: NutritionFacts = {
  kcal100G: 0,
  fatG: 0,
  saturatedFatG: 0,
  carbsG: 0,
  sugarG: 0,
  fiberG: 0,
  proteinG: 0,
  saltG: 0,
};

/** The four values tracked against goals and charts. */
export interface Totals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export const ZERO_TOTALS: Totals = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export function addTotals(a: Totals, b: Totals): Totals {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
  };
}

export function sumTotals(list: readonly Totals[]): Totals {
  return list.reduce(addTotals, ZERO_TOTALS);
}

/** Scales per-100 g facts to a portion. */
export function totalsForPortion(facts: NutritionFacts, grams: number): Totals {
  const factor = grams / 100;
  return {
    kcal: facts.kcal100G * factor,
    protein: facts.proteinG * factor,
    carbs: facts.carbsG * factor,
    fat: facts.fatG * factor,
  };
}

/**
 * Energy split of the macros (4 kcal/g protein and carbs, 9 kcal/g fat), in percent.
 * Each share is rounded on its own, so the three can add up to 99 or 101.
 */
export function macroEnergySplit(totals: Totals): { protein: number; carbs: number; fat: number } {
  const protein = totals.protein * 4;
  const carbs = totals.carbs * 4;
  const fat = totals.fat * 9;
  const sum = protein + carbs + fat;
  if (sum === 0) return { protein: 0, carbs: 0, fat: 0 };
  return {
    protein: Math.round((protein / sum) * 100),
    carbs: Math.round((carbs / sum) * 100),
    fat: Math.round((fat / sum) * 100),
  };
}
