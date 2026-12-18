import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor } from '../../../core/auth/auth.interceptor';
import { AuthStore } from '../../../core/auth/auth.store';
import { NotificationStore } from '../../../core/notifications/notification.store';
import { nextTask } from '../../../../testing/dom';
import {
  catalogFoodDto,
  customFoodDto,
  OATS,
  sampleWeek,
} from '../../../../testing/tracker-fixtures';
import { CatalogStore } from '../../catalog/data/catalog.store';
import { WeekDto } from './tracker.dto';
import { TrackerStore } from './tracker.store';

const BASE = '/api/weeks/w1/d-mon';
const FAIL = { status: 400, statusText: 'Bad Request' };
const DELETED = { status: 204, statusText: 'No Content' };

describe('TrackerStore', () => {
  let store: TrackerStore;
  let http: HttpTestingController;
  let notifications: NotificationStore;

  /** Waits for the requests to leave and for the signals to update. */
  const settle = async () => {
    await nextTask();
    await TestBed.inject(ApplicationRef).whenStable();
  };
  const kcalOf = (id: string) => store.totals().foods.get(id)?.kcal;
  const dayKcal = () => store.totals().days.get('d-mon')?.kcal;
  const lastToast = () => notifications.toasts().at(-1)?.message;

  /** The sample week with a change, as the server would answer it. */
  function weekWith(edit: (week: WeekDto) => void): WeekDto {
    const week = sampleWeek();
    edit(week);
    return week;
  }

  function expectRequest(method: string, url: string): TestRequest {
    return http.expectOne((req) => req.method === method && req.url === url);
  }

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem(
      'trackbites.session',
      JSON.stringify({ token: 't', username: 'me', name: 'Me', since: 2025 }),
    );
    localStorage.setItem('trackbites.year', '2026');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    store = TestBed.inject(TrackerStore);
    http = TestBed.inject(HttpTestingController);
    notifications = TestBed.inject(NotificationStore);

    // Angular asks the API for the weeks and the catalog.
    TestBed.tick();
    http.expectOne('/api/my-aliments').flush([OATS]);
    const load = http.expectOne((req) => req.url === '/api/weeks');
    expect(load.request.params.get('year')).toBe('2026');
    load.flush([sampleWeek()]);
    await settle();
  });

  afterEach(() => http.verify());

  it('loads the year and derives every total', () => {
    expect(store.weeks().map((week) => week.numberWeek)).toEqual([48]);
    expect(kcalOf('f-oats')).toBe(200);
    expect(dayKcal()).toBe(300);
    expect(store.totals().weeks.get('w1')?.kcal).toBe(900);
  });

  it('shows a grams change at once and keeps it when the server confirms', async () => {
    const change = store.setGrams('f-oats', 100);
    expect(kcalOf('f-oats')).toBe(400);
    expect(dayKcal()).toBe(500);
    expect(store.isPending('f-oats')).toBe(true);

    await settle();
    const req = expectRequest('PUT', `${BASE}/m-breakfast/f-oats`);
    expect(req.request.body).toEqual({ grams: 100 });
    req.flush(weekWith((w) => (w.days[0].meals[0].aliments[0].grams = 100)));
    await change;

    expect(kcalOf('f-oats')).toBe(400);
    expect(store.isPending('f-oats')).toBe(false);
  });

  it('rolls back a failed change and tells the user why', async () => {
    const change = store.setGrams('f-oats', 100);
    await settle();
    expectRequest('PUT', `${BASE}/m-breakfast/f-oats`).flush(
      { error: ['Value cannot exceed 9999.99'] },
      FAIL,
    );
    await change;

    expect(kcalOf('f-oats')).toBe(200);
    expect(lastToast()).toBe('Could not change the grams. Value cannot exceed 9999.99');
  });

  it('does not undo the other changes when one fails', async () => {
    const grams = store.setGrams('f-oats', 100);
    const removal = store.deleteFood('f-banana');
    expect(dayKcal()).toBe(400); // 400 kcal of oats, banana gone

    await settle();
    expectRequest('PUT', `${BASE}/m-breakfast/f-oats`).flush({ error: ['nope'] }, FAIL);
    await grams;
    // Only the grams go back: the banana is still gone.
    expect(dayKcal()).toBe(200);

    await settle();
    expectRequest('DELETE', `${BASE}/m-breakfast/f-banana`).flush(null, DELETED);
    await removal;
    expect(dayKcal()).toBe(200);
  });

  it('sends the changes of one week one by one, even if they are about different items', async () => {
    // Each answer is the whole week: an old one arriving late would bring the banana back.
    const grams = store.setGrams('f-oats', 100);
    const removal = store.deleteFood('f-banana');
    await settle();
    const put = expectRequest('PUT', `${BASE}/m-breakfast/f-oats`);
    http.expectNone((req) => req.method === 'DELETE');
    put.flush(weekWith((w) => (w.days[0].meals[0].aliments[0].grams = 100)));
    await grams;

    await settle();
    expectRequest('DELETE', `${BASE}/m-breakfast/f-banana`).flush(null, DELETED);
    await removal;
    expect(store.foodsOf('m-breakfast').map((food) => food.id)).toEqual(['f-oats']);
  });

  it('ignores an answer that arrives after the user changed the year', async () => {
    const grams = store.setGrams('f-oats', 100);
    await settle();
    const put = expectRequest('PUT', `${BASE}/m-breakfast/f-oats`);
    store.setYear(2025);
    TestBed.tick();
    const load = http.expectOne((req) => req.url === '/api/weeks');
    put.flush(sampleWeek());
    await grams;
    load.flush([]);
    await settle();
    expect(store.weeks()).toEqual([]);
  });

  it('loads the year again if a change is confirmed while it was loading', async () => {
    const cheat = store.setCheat('m-dinner', false);
    await settle();
    const put = expectRequest('PUT', '/api/weeks/w1/d-tue/m-dinner');
    const unmarked = weekWith((w) => (w.days[1].meals[0].cheat = false));

    store.reload();
    TestBed.tick();
    const oldLoad = http.expectOne((req) => req.url === '/api/weeks');
    put.flush(unmarked);
    await cheat;
    expect(store.state().meals['m-dinner']?.cheat).toBe(false);

    TestBed.tick();
    expect(oldLoad.cancelled).toBe(true);
    http.expectOne((req) => req.url === '/api/weeks').flush([unmarked]);
    await settle();
    expect(store.state().meals['m-dinner']?.cheat).toBe(false);
  });

  it('sends two quick edits of the same food in order, never in parallel', async () => {
    const first = store.setGrams('f-oats', 60);
    const second = store.setGrams('f-oats', 70);
    expect(store.state().foods['f-oats']?.grams).toBe(70);

    await settle();
    const firstReq = expectRequest('PUT', `${BASE}/m-breakfast/f-oats`);
    expect(firstReq.request.body).toEqual({ grams: 60 });
    http.expectNone((req) => req.method === 'PUT');
    firstReq.flush(weekWith((w) => (w.days[0].meals[0].aliments[0].grams = 60)));
    await first;

    await settle();
    const secondReq = expectRequest('PUT', `${BASE}/m-breakfast/f-oats`);
    expect(secondReq.request.body).toEqual({ grams: 70 });
    secondReq.flush(weekWith((w) => (w.days[0].meals[0].aliments[0].grams = 70)));
    await second;
    expect(store.state().foods['f-oats']?.grams).toBe(70);
  });

  it('moves a food with create + delete and follows its new id afterwards', async () => {
    const move = store.moveFood('f-banana', 'm-lunch');
    expect(store.foodsOf('m-lunch').map((f) => f.name)).toEqual(['Banana']);
    expect(store.totals().meals.get('m-breakfast')?.kcal).toBe(200);

    await settle();
    const create = expectRequest('POST', `${BASE}/m-lunch`);
    expect(create.request.body).toEqual({ name: 'Banana', grams: 0, customKcal: 100 });
    create.flush(
      weekWith((w) =>
        w.days[0].meals[1].aliments.push(customFoodDto('f-banana-2', 'm-lunch', 'Banana', 100)),
      ),
    );
    await settle();
    expectRequest('DELETE', `${BASE}/m-breakfast/f-banana`).flush(null, DELETED);
    await move;

    expect(store.foodsOf('m-lunch').map((f) => f.id)).toEqual(['f-banana-2']);
    expect(store.state().foods['f-banana']).toBeUndefined();

    // An edit made with the old id now reaches the moved food.
    const edit = store.setGrams('f-banana', 30);
    await settle();
    expectRequest('PUT', `${BASE}/m-lunch/f-banana-2`).flush(sampleWeek());
    await edit;
  });

  it('puts a food back and reloads when a move fails', async () => {
    const move = store.moveFood('f-oats', 'm-dinner');
    expect(store.foodsOf('m-dinner')).toHaveLength(2);

    await settle();
    expectRequest('POST', '/api/weeks/w1/d-tue/m-dinner').flush({ error: ['taken'] }, FAIL);
    await move;

    expect(store.foodsOf('m-breakfast').map((f) => f.id)).toEqual(['f-oats', 'f-banana']);
    // The year is fetched again in case the server was left half-changed.
    TestBed.tick();
    http.expectOne((req) => req.url === '/api/weeks').flush([sampleWeek()]);
    await settle();
    expect(store.foodsOf('m-dinner').map((f) => f.id)).toEqual(['f-pizza']);
  });

  it('refuses a move into a meal that already has a food with that name', async () => {
    const week = weekWith((w) =>
      w.days[0].meals[1].aliments.push(catalogFoodDto('f-x', 'm-lunch', 10)),
    );
    // Reload so lunch already contains "Oats".
    store.reload();
    TestBed.tick();
    http.expectOne((req) => req.url === '/api/weeks').flush([week]);
    await settle();

    await store.moveFood('f-oats', 'm-lunch');
    http.expectNone((req) => req.method === 'POST');
    expect(lastToast()).toBe('The target meal already has Oats.');
  });

  it('refuses a meal or a food with a repeated name, ignoring upper and lower case', async () => {
    expect(await store.createMeal('d-mon', 'lunch')).toBeNull();
    expect(lastToast()).toBe('This day already has a meal called lunch.');

    const added = await store.addFood('m-dinner', {
      kind: 'custom',
      name: 'pizza',
      grams: 0,
      kcal: 1,
    });
    expect(added).toBe(false);
    expect(lastToast()).toBe('This meal already has pizza.');
    // http.verify() in afterEach checks that no request was sent.
  });

  it('lists the days from Monday to Sunday, and copies no meal over one with its name', async () => {
    store.reload();
    TestBed.tick();
    const week = weekWith((w) => {
      // The API sends the days in the order they were added: Tuesday first here.
      w.days.reverse();
      w.days[0].meals.push({ id: 'm-x', name: 'LUNCH', cheat: false, day: 'd-tue', aliments: [] });
    });
    http.expectOne((req) => req.url === '/api/weeks').flush([week]);
    await settle();
    expect(store.daysOf('w1').map((day) => day.name)).toEqual(['Monday', 'Tuesday']);

    expect(await store.copyMeal('m-lunch', 'd-tue')).toBe(false);
    expect(lastToast()).toBe('That day already has a meal called Lunch.');
    // http.verify() in afterEach checks that no request was sent.
  });

  it('creates a week and returns its id, or null if the API refuses', async () => {
    const created = store.createWeek(49);
    await settle();
    const req = expectRequest('POST', '/api/weeks');
    expect(req.request.body).toEqual({ numberWeek: 49, year: 2026 });
    req.flush({ id: 'w2', year: 2026, numberWeek: 49, days: [] });
    expect(await created).toBe('w2');
    expect(store.weeks().map((week) => week.numberWeek)).toEqual([49, 48]);

    const refused = store.createWeek(49);
    await settle();
    expectRequest('POST', '/api/weeks').flush({ error: ['Taken'] }, FAIL);
    expect(await refused).toBeNull();
    expect(lastToast()).toBe('Could not create week 49. Taken');
  });

  it('finds the id of a new day even if the API changes its upper and lower case', async () => {
    const created = store.createDay('w1', 'friday');
    await settle();
    expectRequest('POST', '/api/weeks/w1').flush(
      weekWith((w) => w.days.push({ id: 'd-fri', name: 'Friday', week: 'w1', meals: [] })),
    );
    expect(await created).toBe('d-fri');
    expect(store.daysOf('w1').map((day) => day.name)).toEqual(['Monday', 'Tuesday', 'Friday']);
  });

  it('removes a day at once and puts it back if the API refuses', async () => {
    const removal = store.deleteDay('d-tue');
    expect(store.daysOf('w1').map((day) => day.name)).toEqual(['Monday']);
    expect(store.totals().weeks.get('w1')?.kcal).toBe(300);

    await settle();
    expectRequest('DELETE', '/api/weeks/w1/d-tue').flush({ error: ['nope'] }, FAIL);
    expect(await removal).toBe(false);
    expect(store.daysOf('w1').map((day) => day.name)).toEqual(['Monday', 'Tuesday']);
    expect(store.totals().weeks.get('w1')?.kcal).toBe(900);
  });

  it('marks a cheat meal at once', async () => {
    const change = store.setCheat('m-lunch', true);
    expect(store.state().meals['m-lunch']?.cheat).toBe(true);
    await settle();
    const req = expectRequest('PUT', `${BASE}/m-lunch`);
    expect(req.request.body).toEqual({ cheat: true });
    req.flush(weekWith((w) => (w.days[0].meals[1].cheat = true)));
    await change;
    expect(store.state().meals['m-lunch']?.cheat).toBe(true);
  });

  it('deletes a meal and then its week at once, and they stay deleted', async () => {
    const meal = store.deleteMeal('m-lunch');
    expect(store.mealsOf('d-mon').map((m) => m.id)).toEqual(['m-breakfast']);
    await settle();
    expectRequest('DELETE', `${BASE}/m-lunch`).flush(null, DELETED);
    expect(await meal).toBe(true);
    expect(store.mealsOf('d-mon').map((m) => m.id)).toEqual(['m-breakfast']);

    const week = store.deleteWeek('w1');
    expect(store.weeks()).toEqual([]);
    await settle();
    expectRequest('DELETE', '/api/weeks/w1').flush(null, DELETED);
    expect(await week).toBe(true);
    expect(store.weeks()).toEqual([]);
  });

  it('copies a meal by creating it and then each of its foods', async () => {
    const copy = store.copyMeal('m-breakfast', 'd-tue');
    await settle();
    const meal = expectRequest('POST', '/api/weeks/w1/d-tue');
    expect(meal.request.body).toEqual({ name: 'Breakfast' });
    const copied = (w: WeekDto) =>
      w.days[1].meals.push({
        id: 'm-copy',
        name: 'Breakfast',
        cheat: false,
        day: 'd-tue',
        aliments: [],
      });
    meal.flush(weekWith(copied));

    await settle();
    const oats = expectRequest('POST', '/api/weeks/w1/d-tue/m-copy');
    expect(oats.request.body).toEqual({ name: 'Oats', grams: 50, userAliment: 'cat-oats' });
    oats.flush(weekWith(copied));

    await settle();
    const banana = expectRequest('POST', '/api/weeks/w1/d-tue/m-copy');
    expect(banana.request.body).toEqual({ name: 'Banana', grams: 0, customKcal: 100 });
    banana.flush(
      weekWith((w) => {
        copied(w);
        w.days[1].meals[1].aliments.push(
          catalogFoodDto('f-oats-2', 'm-copy', 50),
          customFoodDto('f-banana-2', 'm-copy', 'Banana', 100),
        );
      }),
    );
    expect(await copy).toBe(true);
    expect(store.totals().meals.get('m-copy')?.kcal).toBe(300);
  });

  it('copies the cheat mark of a meal too', async () => {
    const copy = store.copyMeal('m-dinner', 'd-mon');
    await settle();
    const copied = (w: WeekDto, cheat: boolean) =>
      w.days[0].meals.push({ id: 'm-copy', name: 'Dinner', cheat, day: 'd-mon', aliments: [] });
    expectRequest('POST', BASE).flush(weekWith((w) => copied(w, false)));
    await settle();
    expectRequest('POST', `${BASE}/m-copy`).flush(weekWith((w) => copied(w, false)));

    await settle();
    const mark = expectRequest('PUT', `${BASE}/m-copy`);
    expect(mark.request.body).toEqual({ cheat: true });
    mark.flush(weekWith((w) => copied(w, true)));
    expect(await copy).toBe(true);
    expect(store.state().meals['m-copy']?.cheat).toBe(true);
  });

  it('counts 0 for a food deleted from the catalog', async () => {
    const removal = TestBed.inject(CatalogStore).remove('cat-oats');
    http.expectOne('/api/my-aliments/cat-oats').flush(null, DELETED);
    await removal;
    expect(kcalOf('f-oats')).toBe(0);
  });

  it('still shows the kcal when the catalog cannot be loaded', async () => {
    TestBed.inject(CatalogStore).reload();
    TestBed.tick();
    http.expectOne('/api/my-aliments').flush({ error: ['nope'] }, FAIL);
    await settle();
    expect(kcalOf('f-oats')).toBe(200);
  });

  it('loads another year and remembers it', async () => {
    store.setYear(2025);
    TestBed.tick();
    const load = http.expectOne((req) => req.url === '/api/weeks');
    expect(load.request.params.get('year')).toBe('2025');
    load.flush([]);
    await settle();
    expect(store.weeks()).toEqual([]);
    expect(localStorage.getItem('trackbites.year')).toBe('2025');
  });

  it('forgets everything when the session ends', async () => {
    TestBed.inject(AuthStore).expireSession();
    await settle();
    expect(store.weeks()).toEqual([]);
  });
});
