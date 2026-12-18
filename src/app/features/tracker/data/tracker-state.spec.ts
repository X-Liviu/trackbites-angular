import { OATS, OATS_FACTS, sampleWeek } from '../../../../testing/tracker-fixtures';
import {
  findFoodByName,
  mealPath,
  mergeWeek,
  moveFood,
  removeDay,
  removeFood,
  removeMeal,
  removeWeek,
  setCheat,
  setGrams,
} from './tracker-state';
import { compareDays, computeTotals } from './tracker-totals';
import { normalizeWeeks } from './tracker.dto';

const catalog = new Map([[OATS.id, OATS]]);

/** Freezes an object and everything inside: code that edits it instead of a copy will throw. */
function frozen<T extends object>(value: T): T {
  for (const child of Object.values(value)) {
    if (typeof child === 'object' && child !== null) frozen(child);
  }
  return Object.freeze(value);
}

describe('tracker state', () => {
  // Shared by every test, so no test may change it. The undo of a failed request needs this too:
  // the store goes back to the state it had before.
  const state = frozen(normalizeWeeks([sampleWeek()]));

  it('normalizes the nested API response into typed entries', () => {
    expect(state.weeks['w1'].dayIds).toEqual(['d-mon', 'd-tue']);
    expect(state.foods['f-oats']).toMatchObject({ kind: 'catalog', catalogFoodId: 'cat-oats' });
    expect(state.foods['f-banana']).toMatchObject({ kind: 'custom', kcal: 100 });
  });

  it('derives totals for every level from the foods', () => {
    const totals = computeTotals(state, catalog);
    // 50 g oats = 200 kcal, banana = 100 kcal (custom: no macros).
    expect(totals.meals.get('m-breakfast')).toEqual({ kcal: 300, protein: 7, carbs: 30, fat: 3 });
    expect(totals.days.get('d-mon')?.kcal).toBe(300);
    expect(totals.weeks.get('w1')?.kcal).toBe(900);
    expect(totals.meals.get('m-lunch')).toBeUndefined();
  });

  it('uses the current catalog values, so editing a catalog food updates past logs', () => {
    const doubled = { ...OATS, nutritionFacts: { ...OATS_FACTS, kcal100G: 800 } };
    const totals = computeTotals(state, new Map([[OATS.id, doubled]]));
    expect(totals.foods.get('f-oats')?.kcal).toBe(400);
  });

  it('counts 0 for a food deleted from the catalog', () => {
    const totals = computeTotals(state, new Map());
    expect(totals.foods.get('f-oats')?.kcal).toBe(0);
    expect(totals.meals.get('m-breakfast')?.kcal).toBe(100);
  });

  it('uses the facts sent with the week until the catalog loads', () => {
    const totals = computeTotals(state, null);
    expect(totals.foods.get('f-oats')?.kcal).toBe(200);
  });

  it('moves a food between meals and updates both totals', () => {
    const moved = moveFood(state, 'f-banana', 'm-lunch');
    expect(moved.meals['m-breakfast'].foodIds).toEqual(['f-oats']);
    expect(moved.meals['m-lunch'].foodIds).toEqual(['f-banana']);
    const totals = computeTotals(moved, catalog);
    expect(totals.meals.get('m-breakfast')?.kcal).toBe(200);
    expect(totals.meals.get('m-lunch')?.kcal).toBe(100);
    expect(totals.days.get('d-mon')?.kcal).toBe(300);
  });

  it('removes a food from its meal', () => {
    const next = removeFood(state, 'f-banana');
    expect(next.meals['m-breakfast'].foodIds).toEqual(['f-oats']);
    expect(Object.keys(next.foods)).toEqual(['f-oats', 'f-pizza']);
  });

  it('cascades deletes down the tree', () => {
    const next = removeDay(state, 'd-mon');
    expect(next.weeks['w1'].dayIds).toEqual(['d-tue']);
    expect(Object.keys(next.meals)).toEqual(['m-dinner']);
    expect(Object.keys(next.foods)).toEqual(['f-pizza']);
  });

  it('replaces a whole week with the server version', () => {
    const edited = setGrams(removeFood(state, 'f-banana'), 'f-oats', 999);
    const merged = mergeWeek(edited, sampleWeek());
    expect(merged).toEqual(state);
  });

  it('removes a meal with its foods', () => {
    const next = removeMeal(state, 'm-breakfast');
    expect(next.days['d-mon'].mealIds).toEqual(['m-lunch']);
    expect(Object.keys(next.foods)).toEqual(['f-pizza']);
  });

  it('removes a week with everything inside', () => {
    expect(removeWeek(state, 'w1')).toEqual({ weeks: {}, days: {}, meals: {}, foods: {} });
  });

  it('marks and unmarks a cheat meal', () => {
    const marked = setCheat(state, 'm-lunch', true);
    expect(marked.meals['m-lunch'].cheat).toBe(true);
    expect(setCheat(marked, 'm-lunch', false)).toEqual(state);
  });

  it('changes nothing if the id does not exist or the food is already there', () => {
    expect(removeFood(state, 'nope')).toBe(state);
    expect(removeMeal(state, 'nope')).toBe(state);
    expect(removeDay(state, 'nope')).toBe(state);
    expect(removeWeek(state, 'nope')).toBe(state);
    expect(setGrams(state, 'nope', 1)).toBe(state);
    expect(setCheat(state, 'nope', true)).toBe(state);
    expect(moveFood(state, 'f-oats', 'nope')).toBe(state);
    expect(moveFood(state, 'f-oats', 'm-breakfast')).toBe(state);
  });

  it('finds where a meal is, and a food by its name', () => {
    expect(mealPath(state, 'm-dinner')).toEqual({ weekId: 'w1', dayId: 'd-tue' });
    expect(mealPath(state, 'nope')).toBeNull();
    expect(findFoodByName(state, 'm-breakfast', 'Banana')).toBe('f-banana');
    expect(findFoodByName(state, 'm-lunch', 'Banana')).toBeUndefined();
  });

  it('sorts the days from Monday to Sunday, with other names at the end', () => {
    const names = ['Zero day', 'Sunday', 'Cheat day', 'Monday', 'Wednesday'];
    const days = names.map((name) => ({ id: name, weekId: 'w1', name, mealIds: [] }));
    expect(days.sort(compareDays).map((day) => day.name)).toEqual([
      'Monday',
      'Wednesday',
      'Sunday',
      'Cheat day',
      'Zero day',
    ]);
  });
});
