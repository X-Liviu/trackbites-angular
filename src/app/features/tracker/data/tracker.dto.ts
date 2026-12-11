import { CatalogFood } from '../../catalog/data/catalog.models';
import { Day, EMPTY_STATE, LoggedFood, Meal, NewFood, TrackerState, Week } from './tracker.models';

/*
 * The API's side of the tracker. The *Dto types are the JSON exactly as it arrives, and the
 * functions below translate it to the app's models and back.
 */

export interface MealFoodDto {
  id: string;
  meal: string;
  grams: number;
  nameSnapshot: string;
  customKcal: number;
  /** The catalog food, or null if it was typed by hand or later deleted from the catalog. */
  userAliment: CatalogFood | null;
}

export interface MealDto {
  id: string;
  name: string;
  cheat: boolean;
  day: string;
  aliments: MealFoodDto[];
}

export interface DayDto {
  id: string;
  name: string;
  week: string;
  meals: MealDto[];
}

export interface WeekDto {
  id: string;
  year: number;
  numberWeek: number;
  days: DayDto[];
}

/** Also saves which meal the food is in, so the app can go from a food up to its meal. */
function toFood(dto: MealFoodDto, mealId: string): LoggedFood {
  const base = { id: dto.id, mealId, name: dto.nameSnapshot, grams: dto.grams };
  if (dto.userAliment) {
    return {
      ...base,
      kind: 'catalog',
      catalogFoodId: dto.userAliment.id,
      facts: dto.userAliment.nutritionFacts,
    };
  }
  return { ...base, kind: 'custom', kcal: dto.customKcal };
}

/** Adds a week, with all its days, meals and foods, to the flat maps. */
export function addWeekDto(state: TrackerState, dto: WeekDto): TrackerState {
  // Work on copies: signals notice a change only when they get a new object.
  const weeks: Record<string, Week> = { ...state.weeks };
  const days: Record<string, Day> = { ...state.days };
  const meals: Record<string, Meal> = { ...state.meals };
  const foods: Record<string, LoggedFood> = { ...state.foods };

  weeks[dto.id] = {
    id: dto.id,
    year: dto.year,
    numberWeek: dto.numberWeek,
    dayIds: dto.days.map((day) => day.id),
  };
  for (const day of dto.days) {
    days[day.id] = {
      id: day.id,
      weekId: dto.id,
      name: day.name,
      mealIds: day.meals.map((meal) => meal.id),
    };
    for (const meal of day.meals) {
      meals[meal.id] = {
        id: meal.id,
        dayId: day.id,
        name: meal.name,
        cheat: meal.cheat,
        foodIds: meal.aliments.map((food) => food.id),
      };
      for (const food of meal.aliments) foods[food.id] = toFood(food, meal.id);
    }
  }
  return { weeks, days, meals, foods };
}

/** Turns the response of GET /weeks?year= into the tracker state. */
export function normalizeWeeks(raw: unknown): TrackerState {
  if (!Array.isArray(raw)) throw new Error('Unexpected response when loading weeks.');
  return (raw as WeekDto[]).reduce(addWeekDto, EMPTY_STATE);
}

/** Body to add a food: POST /weeks/:weekId/:dayId/:mealId. */
export function newFoodBody(food: NewFood): Record<string, string | number> {
  return food.kind === 'catalog'
    ? { name: food.name, grams: food.grams, userAliment: food.catalogFoodId }
    : { name: food.name, grams: food.grams, customKcal: food.kcal };
}

/** To move or copy a logged food, the API needs it created again in the other meal. */
export function asNewFood(food: LoggedFood): NewFood {
  return food.kind === 'catalog'
    ? { kind: 'catalog', catalogFoodId: food.catalogFoodId, name: food.name, grams: food.grams }
    : { kind: 'custom', name: food.name, grams: food.grams, kcal: food.kcal };
}
