import { macroEnergySplit, sumTotals, totalsForPortion } from './nutrition';

describe('nutrition helpers', () => {
  const oats = {
    kcal100G: 370,
    fatG: 7,
    saturatedFatG: 1.2,
    carbsG: 60,
    sugarG: 1,
    fiberG: 10,
    proteinG: 13,
    saltG: 0,
  };

  it('scales per-100 g facts to the eaten grams', () => {
    expect(totalsForPortion(oats, 50)).toEqual({ kcal: 185, protein: 6.5, carbs: 30, fat: 3.5 });
  });

  it('adds totals field by field', () => {
    const a = { kcal: 100, protein: 10, carbs: 5, fat: 1 };
    expect(sumTotals([a, a, a])).toEqual({ kcal: 300, protein: 30, carbs: 15, fat: 3 });
    expect(sumTotals([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });

  it('splits energy by macro using 4/4/9 kcal per gram', () => {
    expect(macroEnergySplit({ kcal: 0, protein: 25, carbs: 25, fat: 0 })).toEqual({
      protein: 50,
      carbs: 50,
      fat: 0,
    });
    expect(macroEnergySplit({ kcal: 0, protein: 0, carbs: 0, fat: 0 }).fat).toBe(0);
  });
});
