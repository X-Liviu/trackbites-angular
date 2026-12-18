import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { axeViolations } from '../../../testing/axe';
import { buttonOf, fieldOf, nextTask, typeIn } from '../../../testing/dom';
import { EMPTY_FACTS } from '../../domain/nutrition';
import { NotificationStore } from '../../core/notifications/notification.store';
import { ConfirmService } from '../../shared/ui/confirm-dialog';
import { CatalogPage } from './catalog-page';

const FOODS = [
  { id: '1', name: 'Apple', nutritionFacts: EMPTY_FACTS },
  { id: '2', name: 'Oats', nutritionFacts: EMPTY_FACTS },
];

describe('CatalogPage', () => {
  /**
   * Opens the page. `confirmed` is what the user answers in the delete dialog, and `loads` says
   * whether the API sends the foods.
   */
  async function setup({ confirmed = false, loads = true } = {}) {
    const session = { token: 't', username: 'me', name: 'Me', since: 2025 };
    localStorage.setItem('trackbites.session', JSON.stringify(session));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ConfirmService, useValue: { confirm: () => Promise.resolve(confirmed) } },
      ],
    });
    const controller = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CatalogPage);
    TestBed.tick();
    const load = controller.expectOne('/api/my-aliments');
    if (loads) load.flush(FOODS);
    else load.flush(null, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const settle = async () => {
      await nextTask();
      await fixture.whenStable();
    };
    /** Presses the button that a screen reader would call like this, e.g. "Delete Oats". */
    const press = async (name: string) => {
      buttonOf(element, name).click();
      await settle();
    };
    const type = async (input: HTMLInputElement, value: string) => {
      typeIn(input, value);
      await fixture.whenStable();
    };
    const search = (text: string) => type(fieldOf(element, 'Search my foods'), text);
    const visibleFoods = () =>
      Array.from(element.querySelectorAll('#catalog-results > li:not([hidden]) h2'), (heading) =>
        heading.textContent?.trim(),
      );
    const toasts = () =>
      TestBed.inject(NotificationStore)
        .toasts()
        .map((toast) => toast.message);
    return { controller, fixture, element, settle, press, type, search, visibleFoods, toasts };
  }

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  it('deletes nothing if the user cancels', async () => {
    const { press, visibleFoods } = await setup();
    await press('Delete Oats');
    // verify() in afterEach checks that no request was sent.
    expect(visibleFoods()).toEqual(['Apple', 'Oats']);
  });

  it('deletes the food if the user accepts, and moves the focus to the title', async () => {
    const { controller, element, settle, press, visibleFoods, toasts } = await setup({
      confirmed: true,
    });
    await press('Delete Oats');
    controller
      .expectOne({ method: 'DELETE', url: '/api/my-aliments/2' })
      .flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    expect(visibleFoods()).toEqual(['Apple']);
    expect(document.activeElement).toBe(element.querySelector('h1'));
    expect(toasts()).toEqual(['Oats deleted.']);
  });

  it('puts the food back and says why when the API cannot delete it', async () => {
    const { controller, settle, press, visibleFoods, toasts } = await setup({ confirmed: true });
    await press('Delete Oats');
    controller
      .expectOne({ method: 'DELETE', url: '/api/my-aliments/2' })
      .flush({ error: ['Aliment not found.'] }, { status: 404, statusText: 'Not Found' });
    await settle();
    expect(visibleFoods()).toEqual(['Apple', 'Oats']);
    expect(toasts()).toEqual(['Aliment not found.']);
  });

  it('adds a food with the form, which starts open', async () => {
    const { controller, element, settle, press, type, visibleFoods, toasts } = await setup();
    expect(element.querySelector('details')?.open).toBe(true);
    await type(fieldOf(element, 'Name'), 'Banana');
    await press('Add food');
    const request = controller.expectOne({ method: 'POST', url: '/api/my-aliments' });
    expect(request.request.body).toEqual({ name: 'Banana', nutritionFacts: EMPTY_FACTS });
    request.flush({ id: '3', name: 'Banana', nutritionFacts: EMPTY_FACTS });
    await settle();
    expect(visibleFoods()).toEqual(['Apple', 'Banana', 'Oats']);
    expect(toasts()).toEqual(['Banana added to your foods.']);
  });

  it('saves an edited food, closes its form and gives the focus back to Edit', async () => {
    const { controller, element, settle, press, type, toasts } = await setup();
    await press('Edit Apple');
    expect(buttonOf(element, 'Close Apple').getAttribute('aria-expanded')).toBe('true');
    const form = element.querySelector('#catalog-results app-food-form')!;
    await type(fieldOf(form, 'Energy (kcal)'), '52');
    await press('Save changes');

    const request = controller.expectOne({ method: 'PUT', url: '/api/my-aliments/1' });
    expect(request.request.body).toEqual({ kcal100G: 52 });
    request.flush({ ...FOODS[0], nutritionFacts: { ...EMPTY_FACTS, kcal100G: 52 } });
    await settle();
    expect(toasts()).toEqual(['Apple updated.']);
    expect(element.querySelector('#catalog-results app-food-form')).toBeNull();
    expect(document.activeElement).toBe(buttonOf(element, 'Edit Apple'));
    expect(buttonOf(element, 'Edit Apple').getAttribute('aria-expanded')).toBe('false');
  });

  it('explains when the foods cannot be loaded, and loads them again', async () => {
    const { controller, fixture, element } = await setup({ loads: false });
    expect(element.textContent).toContain('Could not load your foods.');
    buttonOf(element, 'Try again').click();
    TestBed.tick();
    controller.expectOne('/api/my-aliments').flush(FOODS);
    await fixture.whenStable();
    expect(element.querySelectorAll('#catalog-results h2')).toHaveLength(2);
  });

  it('searches by name, ignoring upper and lower case', async () => {
    const { element, search, visibleFoods } = await setup();
    await search(' OAT ');
    expect(visibleFoods()).toEqual(['Oats']);
    expect(element.querySelector('#catalog-count')?.textContent?.trim()).toBe('1 of 2 foods');

    await search('pizza');
    expect(visibleFoods()).toEqual([]);
    expect(element.textContent).toContain('No foods match');
  });

  it('keeps what the user was typing in a food that the search hides', async () => {
    const { element, press, type, search } = await setup();
    await press('Edit Apple');
    // Not the form to add a food, which has the same labels: the one inside Apple.
    const energy = () =>
      fieldOf(element.querySelector('#catalog-results app-food-form')!, 'Energy (kcal)');
    await type(energy(), '52');

    await search('oats');
    await search('');
    expect(energy().value).toBe('52');
  });

  it('moves the focus back to Edit when the form is closed', async () => {
    const { press } = await setup();
    await press('Edit Apple');
    await press('Cancel');
    expect(document.activeElement?.textContent?.trim()).toBe('Edit Apple');
  });

  it('breaks no accessibility rule, with a food open to edit', async () => {
    const { element, press } = await setup();
    await press('Edit Apple');
    expect(await axeViolations(element)).toEqual([]);
  });
});
