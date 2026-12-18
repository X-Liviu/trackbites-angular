import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { By } from '@angular/platform-browser';
import { axeViolations } from '../../../testing/axe';
import { catalogFoodDto, customFoodDto, sampleWeek } from '../../../testing/tracker-fixtures';
import { closeTrackerPage, openTrackerPage } from '../../../testing/tracker-page';
import { WeekDto } from './data/tracker.dto';
import { DayPage } from './day-page';
import { MealCard } from './ui/meal-card';

const DAY_URL = '/api/weeks/w1/d-mon';
const DELETED = { status: 204, statusText: '' };

/** The sample week with a change, as the server would answer it. */
function weekWith(edit: (week: WeekDto) => void): WeekDto {
  const week = sampleWeek();
  edit(week);
  return week;
}

describe('DayPage', () => {
  /** Opens Monday of week 48: Breakfast (oats and a banana) and an empty Lunch. */
  async function setup(options: { weekId?: string; weeks?: WeekDto[]; confirmed?: boolean } = {}) {
    const { weekId = 'w1', ...rest } = options;
    const page = await openTrackerPage(DayPage, { ...rest, inputs: { weekId, dayId: 'd-mon' } });
    const foodsIn = (mealId: string) => {
      const card = page.element.querySelector(`#meal-${mealId}`)?.closest('app-meal-card');
      return Array.from(card?.querySelectorAll('.food .name') ?? [], (name) => name.textContent);
    };
    const status = () => page.texts('[role="status"]');
    return { ...page, foodsIn, status };
  }

  afterEach(() => closeTrackerPage());

  it('shows the day, where it is, and its meals with their foods', async () => {
    const { texts, element } = await setup();
    expect(texts('h1')).toEqual(['Monday']);
    expect(element.querySelector('.page-header p')?.textContent).toBe('Monday 23 November 2026');
    expect(texts('app-breadcrumbs a')).toEqual(['Weeks', 'Week 48']);
    // Compared with one day of the default goals.
    expect(texts('app-goal-progress .value')[0]).toBe('300 / 2,000 kcal (15%)');
    expect(texts('app-meal-card h3')).toEqual(['Breakfast', 'Lunch']);
    expect(element.querySelector('#meal-m-breakfast a')?.getAttribute('href')).toBe(
      '/weeks/w1/d-mon/m-breakfast',
    );
    expect(texts('app-meal-card .amount')).toEqual(['50 g · 200 kcal', '100 kcal']);
    // The drop lists have a name for screen readers.
    const lists = element.querySelectorAll('app-meal-card ul');
    expect(Array.from(lists, (list) => list.getAttribute('aria-label'))).toEqual([
      'Foods in Breakfast',
      'Foods in Lunch',
    ]);
    // Breakfast and Lunch already exist, so they are not suggested.
    expect(
      Array.from(element.querySelectorAll('#meal-suggestions option'), (o) =>
        o.getAttribute('value'),
      ),
    ).toEqual(['Morning snack', 'Afternoon snack', 'Dinner']);
  });

  it('moves a food with its Move button, and moves the focus with it', async () => {
    const { texts, choose, press, foodsIn, status, settle, expectRequest } = await setup();
    expect(texts('#move-f-oats option')).toEqual(['Monday · Lunch', 'Tuesday · Dinner']);
    await choose('Move Oats to', 'm-lunch');
    // Picking a meal does nothing yet: on Windows, the arrow keys already change the select.
    expect(foodsIn('m-lunch')).toEqual([]);

    await press('Move Oats');
    expect(foodsIn('m-breakfast')).toEqual(['Banana']);
    expect(foodsIn('m-lunch')).toEqual(['Oats']);
    expect(document.activeElement?.id).toBe('meal-m-lunch');
    expect(status()).toEqual(['Oats moved to Lunch.']);

    // The API cannot move: the food is created in Lunch, then deleted from Breakfast.
    expectRequest('POST', `${DAY_URL}/m-lunch`).flush(
      weekWith((w) => w.days[0].meals[1].aliments.push(catalogFoodDto('f-new', 'm-lunch', 50))),
    );
    await settle();
    expectRequest('DELETE', `${DAY_URL}/m-breakfast/f-oats`).flush(null, DELETED);
    await settle();
    expect(foodsIn('m-lunch')).toEqual(['Oats']);
  });

  it('does not move a food to a meal that already has one with its name', async () => {
    const lunchWithOats = weekWith((w) =>
      w.days[0].meals[1].aliments.push(customFoodDto('f-other', 'm-lunch', 'Oats', 50)),
    );
    const { press, foodsIn, status, toasts } = await setup({ weeks: [lunchWithOats] });
    await press('Move Oats');
    // verify() in afterEach checks that no request was sent.
    expect(foodsIn('m-breakfast')).toEqual(['Oats', 'Banana']);
    expect(toasts()).toEqual(['The target meal already has Oats.']);
    expect(status()).toEqual(['']);
    expect(document.activeElement?.id).not.toBe('meal-m-lunch');
  });

  it('moves a food dropped on another meal, and ignores a drop on its own meal', async () => {
    const { fixture, foodsIn, status, settle, expectRequest } = await setup();
    const [breakfast, lunch] = fixture.debugElement
      .queryAll(By.directive(MealCard))
      .map((card) => card.componentInstance as MealCard);
    const drop = (from: string, to: string) =>
      ({
        previousContainer: { data: from },
        container: { data: to },
        item: { data: 'f-oats' },
      }) as unknown as CdkDragDrop<string>;

    breakfast.dropped.emit(drop('m-breakfast', 'm-breakfast'));
    await settle();
    expect(foodsIn('m-breakfast')).toEqual(['Oats', 'Banana']);
    expect(status()).toEqual(['']);

    lunch.dropped.emit(drop('m-breakfast', 'm-lunch'));
    await settle();
    expect(foodsIn('m-lunch')).toEqual(['Oats']);
    expectRequest('POST', `${DAY_URL}/m-lunch`).flush(
      weekWith((w) => w.days[0].meals[1].aliments.push(catalogFoodDto('f-new', 'm-lunch', 50))),
    );
    await settle();
    expectRequest('DELETE', `${DAY_URL}/m-breakfast/f-oats`).flush(null, DELETED);
    await settle();
  });

  it('marks a meal as a cheat meal at once', async () => {
    const { check, texts, settle, expectRequest } = await setup();
    // The first box is the one of Breakfast.
    await check('Cheat meal');
    expect(texts('#meal-m-breakfast .badge')).toEqual(['cheat meal']);

    const request = expectRequest('PUT', `${DAY_URL}/m-breakfast`);
    expect(request.request.body).toEqual({ cheat: true });
    request.flush(weekWith((w) => (w.days[0].meals[0].cheat = true)));
    await settle();
    expect(texts('#meal-m-breakfast .badge')).toEqual(['cheat meal']);

    await check('Cheat meal');
    expect(texts('#meal-m-breakfast .badge')).toEqual([]);
    const undo = expectRequest('PUT', `${DAY_URL}/m-breakfast`);
    expect(undo.request.body).toEqual({ cheat: false });
    undo.flush(sampleWeek());
    await settle();
  });

  it('moves a food to a meal of another day, and moves the focus to the page', async () => {
    const { choose, press, foodsIn, status, settle, expectRequest } = await setup();
    await choose('Move Oats to', 'm-dinner');
    await press('Move Oats');
    expect(foodsIn('m-breakfast')).toEqual(['Banana']);
    // Dinner is on Tuesday, not on this page.
    expect(document.activeElement?.id).toBe('main');
    expect(status()).toEqual(['Oats moved to Dinner.']);

    expectRequest('POST', '/api/weeks/w1/d-tue/m-dinner').flush(
      weekWith((w) => w.days[1].meals[0].aliments.push(catalogFoodDto('f-new', 'm-dinner', 50))),
    );
    await settle();
    expectRequest('DELETE', `${DAY_URL}/m-breakfast/f-oats`).flush(null, DELETED);
    await settle();
  });

  it('copies a meal to another day only when Copy is pressed', async () => {
    const { texts, choose, press, http, settle, expectRequest, toasts } = await setup();
    expect(texts('#copy-m-lunch option')).toEqual(['Tuesday']);
    await choose('Copy Lunch to', 'd-tue');
    http.expectNone(() => true);

    await press('Copy Lunch');
    const created = weekWith((w) =>
      w.days[1].meals.push({
        id: 'm-copy',
        name: 'Lunch',
        cheat: false,
        day: 'd-tue',
        aliments: [],
      }),
    );
    expectRequest('POST', '/api/weeks/w1/d-tue').flush(created);
    await settle();
    expect(toasts()).toEqual(['Lunch copied to Tuesday.']);
  });

  it('adds a meal with a tidy name and empties the form', async () => {
    const { type, press, field, settle, expectRequest, texts } = await setup();
    await type('New meal', '  Late   snack ');
    await press('Add meal');
    const request = expectRequest('POST', DAY_URL);
    expect(request.request.body).toEqual({ name: 'Late snack' });
    request.flush(
      weekWith((w) =>
        w.days[0].meals.push({
          id: 'm-late',
          name: 'Late snack',
          cheat: false,
          day: 'd-mon',
          aliments: [],
        }),
      ),
    );
    await settle();
    expect(texts('app-meal-card h3')).toEqual(['Breakfast', 'Lunch', 'Late snack']);
    expect(field('New meal').value).toBe('');
  });

  it.each([
    [' lunch ', 'This day already has a meal with that name.'],
    ['   ', 'Give the meal a name.'],
    ['', 'Give the meal a name.'],
    ['x'.repeat(31), 'Use at most 30 characters.'],
  ])('does not add meal "%s": %s', async (value, message) => {
    const { field, type, press, texts } = await setup();
    await type('New meal', value);
    await press('Add meal');
    expect(texts('app-form-field .errors li')).toEqual([message]);
    expect(document.activeElement).toBe(field('New meal'));
  });

  it('deletes a meal after asking, and moves the focus to the page', async () => {
    const { press, texts, settle, expectRequest, toasts } = await setup();
    await press('Delete Lunch');
    expect(texts('app-meal-card h3')).toEqual(['Breakfast']);
    expect(document.activeElement?.id).toBe('main');

    expectRequest('DELETE', `${DAY_URL}/m-lunch`).flush(null, DELETED);
    await settle();
    expect(toasts()).toEqual(['Lunch deleted.']);
  });

  it('goes back to the week when the day is deleted', async () => {
    const { press, navigate, settle, expectRequest, toasts } = await setup();
    await press('Delete day');
    expect(navigate).toHaveBeenCalledWith(['/weeks', 'w1']);

    expectRequest('DELETE', DAY_URL).flush(null, DELETED);
    await settle();
    expect(toasts()).toEqual(['Monday deleted.']);
  });

  it('deletes nothing if the user cancels', async () => {
    const { press, texts, navigate } = await setup({ confirmed: false });
    await press('Delete Lunch');
    await press('Delete day');
    expect(texts('app-meal-card h3')).toEqual(['Breakfast', 'Lunch']);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('breaks no accessibility rule', async () => {
    const { element } = await setup();
    expect(await axeViolations(element)).toEqual([]);
  });

  it('says so when the day is not in the week of the URL', async () => {
    const { texts } = await setup({ weekId: 'w-other' });
    expect(texts('h1')).toEqual(['Day not found']);
  });
});
