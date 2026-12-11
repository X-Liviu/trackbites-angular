import { NutritionFacts } from '../app/domain/nutrition';
import { CatalogFood } from '../app/features/catalog/data/catalog.models';
import { MealFoodDto, WeekDto } from '../app/features/tracker/data/tracker.dto';

/* Test data shared by the tracker specs. The tsconfigs keep this folder out of the app build. */

export const OATS_FACTS: NutritionFacts = {
  kcal100G: 400,
  fatG: 6,
  saturatedFatG: 1,
  carbsG: 60,
  sugarG: 1,
  fiberG: 10,
  proteinG: 14,
  saltG: 0,
};

export const OATS: CatalogFood = { id: 'cat-oats', name: 'Oats', nutritionFacts: OATS_FACTS };

export function catalogFoodDto(id: string, mealId: string, grams: number): MealFoodDto {
  return { id, meal: mealId, grams, nameSnapshot: 'Oats', customKcal: 0, userAliment: OATS };
}

export function customFoodDto(id: string, mealId: string, name: string, kcal: number): MealFoodDto {
  return { id, meal: mealId, grams: 0, nameSnapshot: name, customKcal: kcal, userAliment: null };
}

/**
 * Week 48 with Monday (breakfast: 50 g oats + a 100 kcal banana; lunch: empty)
 * and Tuesday (dinner: a 600 kcal pizza).
 */
export function sampleWeek(): WeekDto {
  return {
    id: 'w1',
    year: 2026,
    numberWeek: 48,
    days: [
      {
        id: 'd-mon',
        name: 'Monday',
        week: 'w1',
        meals: [
          {
            id: 'm-breakfast',
            name: 'Breakfast',
            cheat: false,
            day: 'd-mon',
            aliments: [
              catalogFoodDto('f-oats', 'm-breakfast', 50),
              customFoodDto('f-banana', 'm-breakfast', 'Banana', 100),
            ],
          },
          { id: 'm-lunch', name: 'Lunch', cheat: false, day: 'd-mon', aliments: [] },
        ],
      },
      {
        id: 'd-tue',
        name: 'Tuesday',
        week: 'w1',
        meals: [
          {
            id: 'm-dinner',
            name: 'Dinner',
            cheat: true,
            day: 'd-tue',
            aliments: [customFoodDto('f-pizza', 'm-dinner', 'Pizza', 600)],
          },
        ],
      },
    ],
  };
}
