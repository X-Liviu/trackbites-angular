import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY_FACTS } from '../../domain/nutrition';
import { ConfirmService } from '../../shared/ui/confirm-dialog';
import { CatalogPage } from './catalog-page';

const FOODS = [
  { id: '1', name: 'Apple', nutritionFacts: EMPTY_FACTS },
  { id: '2', name: 'Oats', nutritionFacts: EMPTY_FACTS },
];

describe('CatalogPage', () => {
  /** Opens the page. `confirmed` is what the user answers in the delete dialog. */
  async function setup(confirmed = false) {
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
    controller.expectOne('/api/my-aliments').flush(FOODS);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    /** Presses the button that a screen reader would call like this, e.g. "Delete Oats". */
    const press = async (name: string) => {
      const buttons = Array.from(element.querySelectorAll('button'));
      const button = buttons.filter((b) => b.textContent?.trim() === name).at(-1);
      if (!button) throw new Error(`No button ${name}`);
      button.click();
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const type = async (input: HTMLInputElement | null, value: string) => {
      if (!input) throw new Error('No input');
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const search = (text: string) => type(element.querySelector('#catalog-search'), text);
    const visibleFoods = () =>
      Array.from(element.querySelectorAll('#catalog-results > li:not([hidden]) h2'), (heading) =>
        heading.textContent?.trim(),
      );
    return { controller, element, press, type, search, visibleFoods };
  }

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  it('deletes nothing if the user cancels', async () => {
    const { press, visibleFoods } = await setup(false);
    await press('Delete Oats');
    // verify() in afterEach checks that no request was sent.
    expect(visibleFoods()).toEqual(['Apple', 'Oats']);
  });

  it('deletes the food if the user accepts, and moves the focus to the title', async () => {
    const { controller, element, press, visibleFoods } = await setup(true);
    await press('Delete Oats');
    controller
      .expectOne({ method: 'DELETE', url: '/api/my-aliments/2' })
      .flush(null, { status: 204, statusText: 'No Content' });
    expect(visibleFoods()).toEqual(['Apple']);
    expect(document.activeElement).toBe(element.querySelector('h1'));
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
    const energy = () => element.querySelector<HTMLInputElement>('app-catalog-item input');
    await type(energy(), '52');

    await search('oats');
    await search('');
    expect(energy()?.value).toBe('52');
  });

  it('moves the focus back to Edit when the form is closed', async () => {
    const { press } = await setup();
    await press('Edit Apple');
    await press('Cancel');
    expect(document.activeElement?.textContent?.trim()).toBe('Edit Apple');
  });
});
