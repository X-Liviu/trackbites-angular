import { CatalogFood } from '../catalog/data/catalog.models';
import {
  catalogFoodDto,
  customFoodDto,
  OATS,
  OATS_FACTS,
  sampleWeek,
} from '../../../testing/tracker-fixtures';
import { axeViolations } from '../../../testing/axe';
import { textOf } from '../../../testing/dom';
import { closeTrackerPage, openTrackerPage } from '../../../testing/tracker-page';
import { MealFoodDto } from './data/tracker.dto';
import { MealPage } from './meal-page';

const MEAL_URL = '/api/weeks/w1/d-mon/m-breakfast';
const RICE: CatalogFood = {
  id: 'cat-rice',
  name: 'Rice',
  nutritionFacts: { ...OATS_FACTS, kcal100G: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 },
};

/** The sample week with more foods in Breakfast, as the server would answer it. */
function breakfastWith(...foods: MealFoodDto[]) {
  const week = sampleWeek();
  week.days[0].meals[0].aliments.push(...foods);
  return week;
}

describe('MealPage', () => {
  /** Opens Breakfast of Monday: 50 g of oats (200 kcal) and a 100 kcal banana. */
  async function setup(options: { mealId?: string; dayId?: string; catalog?: CatalogFood[] } = {}) {
    const { mealId = 'm-breakfast', dayId = 'd-mon', catalog = [OATS, RICE] } = options;
    const page = await openTrackerPage(MealPage, {
      catalog,
      inputs: { weekId: 'w1', dayId, mealId },
    });
    const foodNames = () => page.texts('.food h3');
    const errors = () => page.texts('app-add-food-form .errors li');
    const pickOneOff = () => page.check('One-off food (only calories)');
    return { ...page, foodNames, errors, pickOneOff };
  }

  afterEach(() => closeTrackerPage());

  it('shows the meal, where it is, and its foods', async () => {
    const { texts, field, foodNames, element } = await setup();
    expect(texts('h1')).toEqual(['Breakfast']);
    expect(texts('app-breadcrumbs a')).toEqual(['Weeks', 'Week 48', 'Monday']);
    expect(texts('app-breadcrumbs [aria-current="page"]')).toEqual(['Breakfast']);
    expect(texts('.page-header app-macro-summary strong')).toEqual(['300 kcal']);
    expect(foodNames()).toEqual(['Oats', 'Banana']);
    expect(texts('.food .badge')).toEqual(['from my foods', 'one-off']);
    // Only the catalog food has grams to edit.
    expect(field('Grams of Oats').value).toBe('50');
    expect(element.querySelectorAll('app-grams-editor')).toHaveLength(1);
  });

  it('adds a food from the catalog, showing the portion first', async () => {
    const { choose, type, press, texts, settle, expectRequest, foodNames, field, toasts } =
      await setup();
    await choose('Food', 'cat-rice');
    await type('Grams', '200');
    expect(texts('.preview strong')).toEqual(['260 kcal']);

    await press('Add to meal');
    const request = expectRequest('POST', MEAL_URL);
    expect(request.request.body).toEqual({ name: 'Rice', grams: 200, userAliment: 'cat-rice' });
    request.flush(
      breakfastWith({
        ...catalogFoodDto('f-rice', 'm-breakfast', 200),
        nameSnapshot: 'Rice',
        userAliment: RICE,
      }),
    );
    await settle();

    expect(foodNames()).toEqual(['Oats', 'Banana', 'Rice']);
    expect(toasts()).toEqual(['Rice added.']);
    // Ready for the next one.
    expect(field('Food').value).toBe('');
    expect(field('Grams').value).toBe('100');
  });

  it('adds a one-off food with a tidy name, and shows its grams', async () => {
    const { pickOneOff, type, press, settle, expectRequest, foodNames, texts } = await setup();
    await pickOneOff();
    await type('Name', '  Greek   yogurt ');
    await type('Calories (kcal)', '120');
    await type('Grams (optional)', '150');
    await press('Add to meal');

    const request = expectRequest('POST', MEAL_URL);
    expect(request.request.body).toEqual({ name: 'Greek yogurt', grams: 150, customKcal: 120 });
    const yogurt = customFoodDto('f-yogurt', 'm-breakfast', 'Greek yogurt', 120);
    request.flush(breakfastWith({ ...yogurt, grams: 150 }));
    await settle();
    expect(foodNames()).toEqual(['Oats', 'Banana', 'Greek yogurt']);
    // The banana was logged without grams, so it shows none.
    expect(texts('.food .muted')).toEqual(['150 g']);
  });

  it('adds a one-off food right at the limits: 30 characters and 0 g', async () => {
    const { pickOneOff, type, press, settle, expectRequest } = await setup();
    const name = 'x'.repeat(30);
    await pickOneOff();
    await type('Name', name);
    await type('Calories (kcal)', '5');
    await type('Grams (optional)', '0');
    await press('Add to meal');

    const request = expectRequest('POST', MEAL_URL);
    expect(request.request.body).toEqual({ name, grams: 0, customKcal: 5 });
    request.flush(breakfastWith(customFoodDto('f-x', 'm-breakfast', name, 5)));
    await settle();
  });

  it.each([
    ['Name', '   ', 'Name the food.'],
    ['Name', 'x'.repeat(31), 'Use at most 30 characters.'],
    ['Calories (kcal)', '10000', 'Use at most 9999.99 kcal.'],
    ['Grams (optional)', '10000', 'Use at most 9999.99 g.'],
  ])('does not add a one-off food with %s = "%s": %s', async (label, value, message) => {
    const { pickOneOff, type, press, errors } = await setup();
    await pickOneOff();
    await type('Name', 'Tea');
    await type('Calories (kcal)', '5');
    await type(label, value);
    await press('Add to meal');
    expect(errors()).toEqual([message]);
    // verify() in afterEach checks that no request was sent.
  });

  it('does not add more than 9999.99 g of a catalog food', async () => {
    const { choose, type, press, errors } = await setup();
    await choose('Food', 'cat-rice');
    await type('Grams', '10000');
    await press('Add to meal');
    expect(errors()).toEqual(['Use at most 9999.99 g.']);
  });

  it('checks only the fields of the chosen source', async () => {
    const { field, press, errors, pickOneOff, type } = await setup();
    await press('Add to meal');
    expect(errors()).toEqual(['Choose a food.']);
    expect(document.activeElement).toBe(field('Food'));

    await pickOneOff();
    await press('Add to meal');
    expect(errors()).toEqual(['Name the food.', 'Enter the calories.']);
    expect(document.activeElement).toBe(field('Name'));

    await type('Name', 'banana');
    await type('Calories (kcal)', '0');
    await type('Grams (optional)', '-5');
    expect(errors()).toEqual([
      'This meal already has banana.',
      'Enter more than 0 kcal.',
      'Cannot be negative.',
    ]);
    // verify() in afterEach checks that no request was sent.
  });

  it('does not add a catalog food that the meal already has', async () => {
    const { choose, press, errors } = await setup();
    await choose('Food', 'cat-oats');
    await press('Add to meal');
    expect(errors()).toEqual(['This meal already has Oats.']);
  });

  it('offers the catalog only when it has foods', async () => {
    const { element, pickOneOff } = await setup({ catalog: [] });
    expect(element.textContent).toContain('Your catalog is empty.');
    expect(element.querySelector('app-submit-button')).toBeNull();

    await pickOneOff();
    expect(textOf(element.querySelector('app-submit-button')!)).toBe('Add to meal');
  });

  it('changes the grams at once and saves them', async () => {
    const { type, press, texts, settle, expectRequest } = await setup();
    await type('Grams of Oats', '80');
    await press('Save grams of Oats');
    // 80 g of oats at 400 kcal per 100 g, plus the banana.
    expect(texts('.page-header app-macro-summary strong')).toEqual(['420 kcal']);

    const request = expectRequest('PUT', `${MEAL_URL}/f-oats`);
    expect(request.request.body).toEqual({ grams: 80 });
    request.flush(sampleWeek());
    await settle();
  });

  it('does not save grams that are the same or not valid', async () => {
    const { type, press, texts } = await setup();
    await press('Save grams of Oats');
    await type('Grams of Oats', '0');
    await press('Save grams of Oats');
    expect(texts('app-grams-editor .errors li')).toEqual(['Enter more than 0 g.']);
    await type('Grams of Oats', '');
    expect(texts('app-grams-editor .errors li')).toEqual(['Enter the grams.']);
    await type('Grams of Oats', '10000');
    expect(texts('app-grams-editor .errors li')).toEqual(['Use at most 9999.99 g.']);
    // Any amount above 0 is fine, even less than 1 g.
    await type('Grams of Oats', '0.5');
    expect(texts('app-grams-editor .errors li')).toEqual([]);
    // verify() in afterEach checks that no request was sent.
  });

  it('deletes a food and moves the focus to the page', async () => {
    const { press, foodNames, settle, expectRequest } = await setup();
    await press('Delete Banana');
    expect(foodNames()).toEqual(['Oats']);
    expect(document.activeElement?.id).toBe('main');

    expectRequest('DELETE', `${MEAL_URL}/f-banana`).flush(null, { status: 204, statusText: '' });
    await settle();
  });

  it('marks the meal as a cheat meal', async () => {
    const { check, texts, settle, expectRequest } = await setup();
    await check('Cheat meal');
    expect(texts('h1 .badge')).toEqual(['cheat meal']);
    const request = expectRequest('PUT', MEAL_URL);
    expect(request.request.body).toEqual({ cheat: true });
    request.flush(sampleWeek());
    await settle();

    // The server said no cheat: the box follows it, and a second click marks it again.
    await check('Cheat meal');
    expect(expectRequest('PUT', MEAL_URL).request.body).toEqual({ cheat: true });
  });

  it('unmarks a cheat meal', async () => {
    const { check, settle, expectRequest } = await setup({ mealId: 'm-dinner', dayId: 'd-tue' });
    await check('Cheat meal');
    const request = expectRequest('PUT', '/api/weeks/w1/d-tue/m-dinner');
    expect(request.request.body).toEqual({ cheat: false });
    request.flush(sampleWeek());
    await settle();
  });

  it('breaks no accessibility rule, with and without errors', async () => {
    const { element, press } = await setup();
    expect(await axeViolations(element)).toEqual([]);
    await press('Add to meal');
    expect(await axeViolations(element)).toEqual([]);
  });

  it('says so when the meal is not in the day of the URL', async () => {
    const { texts } = await setup({ mealId: 'm-dinner' });
    expect(texts('h1')).toEqual(['Meal not found']);
  });
});
