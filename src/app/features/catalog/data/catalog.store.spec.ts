import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { nextTask } from '../../../../testing/dom';
import { AuthStore } from '../../../core/auth/auth.store';
import { EMPTY_FACTS, NutritionFacts } from '../../../domain/nutrition';
import { CatalogFood } from './catalog.models';
import { CatalogStore } from './catalog.store';

const food = (id: string, name: string): CatalogFood => ({ id, name, nutritionFacts: EMPTY_FACTS });

describe('CatalogStore', () => {
  let store: CatalogStore;
  let controller: HttpTestingController;

  beforeEach(async () => {
    // A stored session makes the resource fetch as soon as the store exists.
    localStorage.setItem(
      'trackbites.session',
      JSON.stringify({ token: 'jwt-123', username: 'me', name: 'Me', since: 2025 }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    store = TestBed.inject(CatalogStore);
    controller = TestBed.inject(HttpTestingController);
    TestBed.tick();
    controller.expectOne('/api/my-aliments').flush([food('2', 'oats'), food('1', 'Apple')]);
    await TestBed.inject(ApplicationRef).whenStable();
  });

  afterEach(() => {
    controller.verify();
    localStorage.clear();
  });

  it('lists the foods by name, ignoring case', () => {
    expect(store.foods().map((f) => f.name)).toEqual(['Apple', 'oats']);
  });

  it('removes a food at once and puts it back if the API refuses', async () => {
    const removal = store.remove('1');
    expect(store.foods().map((f) => f.id)).toEqual(['2']);

    controller
      .expectOne({ method: 'DELETE', url: '/api/my-aliments/1' })
      .flush({ error: ['Aliment not found.'] }, { status: 404, statusText: 'Not Found' });

    await expect(removal).rejects.toMatchObject({ status: 404 });
    expect(store.foods().map((f) => f.id)).toEqual(['1', '2']);
  });

  it('sends only the changed nutrients, one after another', async () => {
    const apple = food('1', 'Apple');
    const saved = (facts: Partial<NutritionFacts>): CatalogFood => ({
      ...apple,
      nutritionFacts: { ...EMPTY_FACTS, ...facts },
    });
    const expectPut = async (body: Partial<NutritionFacts>) => {
      // The next request starts in a microtask after the previous response.
      await nextTask();
      const request = controller.expectOne({ method: 'PUT', url: '/api/my-aliments/1' });
      expect(request.request.body).toEqual(body);
      return request;
    };

    const update = store.updateFacts('1', { ...EMPTY_FACTS, kcal100G: 52, carbsG: 14 });
    // expectOne also proves that the second request waits for the first.
    (await expectPut({ kcal100G: 52 })).flush(saved({ kcal100G: 52 }));
    (await expectPut({ carbsG: 14 })).flush(saved({ kcal100G: 52, carbsG: 14 }));
    await update;

    expect(store.byId().get('1')).toEqual(saved({ kcal100G: 52, carbsG: 14 }));
  });

  it('adds a new food to the list', async () => {
    const creation = store.create('Banana', EMPTY_FACTS);
    const request = controller.expectOne({ method: 'POST', url: '/api/my-aliments' });
    expect(request.request.body).toEqual({ name: 'Banana', nutritionFacts: EMPTY_FACTS });
    request.flush(food('3', 'Banana'));
    await creation;
    expect(store.foods().map((f) => f.name)).toEqual(['Apple', 'Banana', 'oats']);
  });

  it('explains why the list could not be loaded', async () => {
    store.reload();
    TestBed.tick();
    controller.expectOne('/api/my-aliments').flush(null, { status: 500, statusText: 'Error' });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(store.errorMessage()).toBe('Could not load your foods.');
    expect(store.foods()).toEqual([]);
  });

  it('empties when the user logs out, without asking the API again', async () => {
    TestBed.inject(AuthStore).logout();
    await TestBed.inject(ApplicationRef).whenStable();
    // controller.verify() in afterEach checks that no request was sent.
    expect(store.foods()).toEqual([]);
  });
});
