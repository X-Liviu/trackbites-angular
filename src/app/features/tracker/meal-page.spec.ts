import { CatalogFood } from '../catalog/data/catalog.models';
import {
  catalogFoodDto,
  customFoodDto,
  OATS,
  OATS_FACTS,
  sampleWeek,
} from '../../../testing/tracker-fixtures';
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
    const pickSource = async (source: 'catalog' | 'custom') => {
      page.element
        .querySelector<HTMLInputElement>(`input[type="radio"][value="${source}"]`)
        ?.click();
      await page.settle();
    };
    return { ...page, foodNames, errors, pickSource };
  }

  afterEach(() => closeTrackerPage());

  it('shows the meal, where it is, and its foods', async () => {
    const { texts, foodNames, element } = await setup();
    expect(texts('h1')).toEqual(['Breakfast']);
    expect(texts('app-breadcrumbs a')).toEqual(['Weeks', 'Week 48', 'Monday']);
    expect(texts('app-breadcrumbs [aria-current="page"]')).toEqual(['Breakfast']);
    expect(texts('.page-header app-macro-summary strong')).toEqual(['300 kcal']);
    expect(foodNames()).toEqual(['Oats', 'Banana']);
    expect(texts('.food .badge')).toEqual(['from my foods', 'one-off']);
    // Only the catalog food has grams to edit.
    const grams = element.querySelectorAll<HTMLInputElement>('app-grams-editor input');
    expect(Array.from(grams, (input) => input.value)).toEqual(['50']);
  });

  it('adds a food from the catalog, showing the portion first', async () => {
    const { choose, type, submit, texts, settle, expectRequest, foodNames, field, toasts } =
      await setup();
    await choose('#add-catalog-food', 'cat-rice');
    await type('#add-grams', '200');
    expect(texts('.preview strong')).toEqual(['260 kcal']);

    await submit('app-add-food-form form');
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
    expect(field<HTMLSelectElement>('#add-catalog-food').value).toBe('');
    expect(field<HTMLInputElement>('#add-grams').value).toBe('100');
  });

  it('adds a one-off food with a tidy name and no grams', async () => {
    const { pickSource, type, submit, settle, expectRequest, foodNames } = await setup();
    await pickSource('custom');
    await type('#add-name', '  Greek   yogurt ');
    await type('#add-kcal', '120');
    await submit('app-add-food-form form');

    const request = expectRequest('POST', MEAL_URL);
    expect(request.request.body).toEqual({ name: 'Greek yogurt', grams: 0, customKcal: 120 });
    request.flush(breakfastWith(customFoodDto('f-yogurt', 'm-breakfast', 'Greek yogurt', 120)));
    await settle();
    expect(foodNames()).toEqual(['Oats', 'Banana', 'Greek yogurt']);
  });

  it('checks only the fields of the chosen source', async () => {
    const { submit, errors, pickSource, type } = await setup();
    await submit('app-add-food-form form');
    expect(errors()).toEqual(['Choose a food.']);
    expect(document.activeElement?.id).toBe('add-catalog-food');

    await pickSource('custom');
    await submit('app-add-food-form form');
    expect(errors()).toEqual(['Name the food.', 'Enter the calories.']);
    expect(document.activeElement?.id).toBe('add-name');

    await type('#add-name', 'banana');
    await type('#add-kcal', '0');
    await type('#add-custom-grams', '-5');
    expect(errors()).toEqual([
      'This meal already has banana.',
      'Enter more than 0 kcal.',
      'Cannot be negative.',
    ]);
    // verify() in afterEach checks that no request was sent.
  });

  it('does not add a catalog food that the meal already has', async () => {
    const { choose, submit, errors } = await setup();
    await choose('#add-catalog-food', 'cat-oats');
    await submit('app-add-food-form form');
    expect(errors()).toEqual(['This meal already has Oats.']);
  });

  it('offers the catalog only when it has foods', async () => {
    const { element, pickSource } = await setup({ catalog: [] });
    expect(element.textContent).toContain('Your catalog is empty.');
    expect(element.querySelector('app-submit-button')).toBeNull();

    await pickSource('custom');
    expect(element.querySelector('app-submit-button')).not.toBeNull();
  });

  it('changes the grams at once and saves them', async () => {
    const { type, press, texts, settle, expectRequest } = await setup();
    await type('app-grams-editor input', '80');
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
    await type('app-grams-editor input', '0');
    await press('Save grams of Oats');
    expect(texts('app-grams-editor .errors li')).toEqual(['Enter more than 0 g.']);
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
    const { element, texts, settle, expectRequest } = await setup();
    element.querySelector<HTMLInputElement>('.page-header input[type="checkbox"]')?.click();
    await settle();
    expect(texts('h1 .badge')).toEqual(['cheat meal']);
    const request = expectRequest('PUT', MEAL_URL);
    expect(request.request.body).toEqual({ cheat: true });
    request.flush(sampleWeek());
    await settle();

    // The server said no cheat: the box follows it, and a second click marks it again.
    element.querySelector<HTMLInputElement>('.page-header input[type="checkbox"]')?.click();
    await settle();
    expect(expectRequest('PUT', MEAL_URL).request.body).toEqual({ cheat: true });
  });

  it('unmarks a cheat meal', async () => {
    const { element, settle, expectRequest } = await setup({ mealId: 'm-dinner', dayId: 'd-tue' });
    element.querySelector<HTMLInputElement>('.page-header input[type="checkbox"]')?.click();
    await settle();
    const request = expectRequest('PUT', '/api/weeks/w1/d-tue/m-dinner');
    expect(request.request.body).toEqual({ cheat: false });
    request.flush(sampleWeek());
    await settle();
  });

  it('says so when the meal is not in the day of the URL', async () => {
    const { texts } = await setup({ mealId: 'm-dinner' });
    expect(texts('h1')).toEqual(['Meal not found']);
  });
});
