import { sampleWeek } from '../../../../testing/tracker-fixtures';
import { asNewFood, newFoodBody, normalizeWeeks } from './tracker.dto';

describe('tracker dto', () => {
  const state = normalizeWeeks([sampleWeek()]);

  it('refuses an answer that is not a list', () => {
    expect(() => normalizeWeeks({ error: 'nope' })).toThrow(
      'Unexpected response when loading weeks.',
    );
  });

  it('turns a catalog food into the body to create it again', () => {
    expect(newFoodBody(asNewFood(state.foods['f-oats']))).toEqual({
      name: 'Oats',
      grams: 50,
      userAliment: 'cat-oats',
    });
  });

  it('turns a food typed by hand into the body to create it again', () => {
    expect(newFoodBody(asNewFood(state.foods['f-banana']))).toEqual({
      name: 'Banana',
      grams: 0,
      customKcal: 100,
    });
  });
});
