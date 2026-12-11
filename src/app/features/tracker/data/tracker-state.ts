import { addWeekDto, WeekDto } from './tracker.dto';
import { TrackerState } from './tracker.models';

/*
 * The changes a user can make to the tracker. They are pure functions: each one takes a state
 * and returns a new one, without touching the original. If the id does not exist, the state
 * comes back as is.
 */

/** Copy of a map without some ids. */
function without<T>(record: Readonly<Record<string, T>>, ids: Iterable<string>): Record<string, T> {
  const copy = { ...record };
  for (const id of ids) delete copy[id];
  return copy;
}

/** Removes the food and its id from the meal's list. */
export function removeFood(state: TrackerState, foodId: string): TrackerState {
  const food = state.foods[foodId];
  if (!food) return state;
  const meal = state.meals[food.mealId];
  return {
    ...state,
    foods: without(state.foods, [foodId]),
    meals: meal
      ? {
          ...state.meals,
          [meal.id]: { ...meal, foodIds: meal.foodIds.filter((id) => id !== foodId) },
        }
      : state.meals,
  };
}

/** Removes the meal and its foods. */
export function removeMeal(state: TrackerState, mealId: string): TrackerState {
  const meal = state.meals[mealId];
  if (!meal) return state;
  const day = state.days[meal.dayId];
  return {
    ...state,
    foods: without(state.foods, meal.foodIds),
    meals: without(state.meals, [mealId]),
    days: day
      ? { ...state.days, [day.id]: { ...day, mealIds: day.mealIds.filter((id) => id !== mealId) } }
      : state.days,
  };
}

/** Removes the day, its meals and their foods. */
export function removeDay(state: TrackerState, dayId: string): TrackerState {
  const day = state.days[dayId];
  if (!day) return state;
  // Remove the meals one by one, each starting from the result of the previous one.
  const withoutMeals = day.mealIds.reduce(removeMeal, state);
  const week = withoutMeals.weeks[day.weekId];
  return {
    ...withoutMeals,
    days: without(withoutMeals.days, [dayId]),
    weeks: week
      ? {
          ...withoutMeals.weeks,
          [week.id]: { ...week, dayIds: week.dayIds.filter((id) => id !== dayId) },
        }
      : withoutMeals.weeks,
  };
}

/** Removes the week and everything inside it. */
export function removeWeek(state: TrackerState, weekId: string): TrackerState {
  const week = state.weeks[weekId];
  if (!week) return state;
  const withoutDays = week.dayIds.reduce(removeDay, state);
  return { ...withoutDays, weeks: without(withoutDays.weeks, [weekId]) };
}

/** Replaces a week, and everything inside it, with the version the server sent. */
export function mergeWeek(state: TrackerState, dto: WeekDto): TrackerState {
  return addWeekDto(removeWeek(state, dto.id), dto);
}

export function setGrams(state: TrackerState, foodId: string, grams: number): TrackerState {
  const food = state.foods[foodId];
  if (!food) return state;
  return { ...state, foods: { ...state.foods, [foodId]: { ...food, grams } } };
}

export function setCheat(state: TrackerState, mealId: string, cheat: boolean): TrackerState {
  const meal = state.meals[mealId];
  if (!meal) return state;
  return { ...state, meals: { ...state.meals, [mealId]: { ...meal, cheat } } };
}

/** Moves a food to another meal: at position `index`, or at the end if there is none. */
export function moveFood(
  state: TrackerState,
  foodId: string,
  targetMealId: string,
  index?: number,
): TrackerState {
  const food = state.foods[foodId];
  const source = food ? state.meals[food.mealId] : undefined;
  const target = state.meals[targetMealId];
  if (!food || !source || !target || source.id === target.id) return state;

  const targetIds = [...target.foodIds];
  targetIds.splice(index ?? targetIds.length, 0, foodId);
  return {
    ...state,
    foods: { ...state.foods, [foodId]: { ...food, mealId: targetMealId } },
    meals: {
      ...state.meals,
      [source.id]: { ...source, foodIds: source.foodIds.filter((id) => id !== foodId) },
      [target.id]: { ...target, foodIds: targetIds },
    },
  };
}

/** The week and day a meal belongs to: the API URLs need both. */
export function mealPath(
  state: TrackerState,
  mealId: string,
): { weekId: string; dayId: string } | null {
  const meal = state.meals[mealId];
  const day = meal ? state.days[meal.dayId] : undefined;
  return meal && day ? { weekId: day.weekId, dayId: day.id } : null;
}

/** Id of the food with this name inside a meal (names are unique per meal). */
export function findFoodByName(
  state: TrackerState,
  mealId: string,
  name: string,
): string | undefined {
  return state.meals[mealId]?.foodIds.find((id) => state.foods[id]?.name === name);
}
