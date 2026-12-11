import { OATS, OATS_FACTS, sampleWeek } from '../../../../testing/tracker-fixtures';
import { mergeWeek, moveFood, removeDay, removeFood, setGrams } from './tracker-state';
import { computeTotals } from './tracker-totals';
import { normalizeWeeks } from './tracker.dto';

const catalog = new Map([[OATS.id, OATS]]);

describe('tracker state', () => {
  const state = normalizeWeeks([sampleWeek()]);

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

  it('cascades deletes down the tree', () => {
    const next = removeDay(state, 'd-mon');
    expect(next.weeks['w1'].dayIds).toEqual(['d-tue']);
    expect(next.meals['m-breakfast']).toBeUndefined();
    expect(next.foods['f-oats']).toBeUndefined();
    expect(next.foods['f-pizza']).toBeDefined();
  });

  it('replaces a whole week with the server version', () => {
    const edited = setGrams(removeFood(state, 'f-banana'), 'f-oats', 999);
    const merged = mergeWeek(edited, sampleWeek());
    expect(merged).toEqual(state);
  });
});
