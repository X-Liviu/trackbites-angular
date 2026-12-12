import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NotificationStore } from '../app/core/notifications/notification.store';
import { CatalogFood } from '../app/features/catalog/data/catalog.models';
import { WeekDto } from '../app/features/tracker/data/tracker.dto';
import { ConfirmService } from '../app/shared/ui/confirm-dialog';
import { OATS, sampleWeek } from './tracker-fixtures';

/* Opens a tracker page as a user would see it, with the year 2026 already loaded from the API. */

interface PageOptions {
  /** What the API answers for 2026. */
  weeks?: WeekDto[];
  /** The user's food catalog. */
  catalog?: CatalogFood[];
  /** The page inputs, such as the ids that come from the URL. */
  inputs?: Record<string, unknown>;
  /** What the user answers in the confirm dialogs. */
  confirmed?: boolean;
}

export async function openTrackerPage<T>(component: Type<T>, options: PageOptions = {}) {
  const { weeks = [sampleWeek()], catalog = [OATS], inputs = {}, confirmed = true } = options;
  localStorage.setItem(
    'trackbites.session',
    JSON.stringify({ token: 't', username: 'me', name: 'Me', since: 2025 }),
  );
  localStorage.setItem('trackbites.year', '2026');
  // focusMain() looks for the <main> of the app shell, which is not part of these tests.
  const main = document.createElement('main');
  main.id = 'main';
  main.tabIndex = -1;
  document.body.append(main);

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: ConfirmService, useValue: { confirm: () => Promise.resolve(confirmed) } },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(component);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  const element = fixture.nativeElement as HTMLElement;

  /** Waits for requests to leave, for async handlers to finish and for the page to update. */
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };

  TestBed.tick();
  http.expectOne('/api/my-aliments').flush(catalog);
  http.expectOne((req) => req.url === '/api/weeks').flush(weeks);
  await settle();

  /** Presses the button that a screen reader would call like this, e.g. "Delete week 48". */
  const press = async (name: string) => {
    const button = Array.from(element.querySelectorAll('button')).find(
      (b) => b.textContent?.replace(/\s+/g, ' ').trim() === name,
    );
    if (!button) throw new Error(`No button ${name}`);
    button.click();
    await settle();
  };
  const field = <E extends HTMLInputElement | HTMLSelectElement>(selector: string) => {
    const found = element.querySelector<E>(selector);
    if (!found) throw new Error(`No field ${selector}`);
    return found;
  };
  const type = async (selector: string, value: string) => {
    const input = field<HTMLInputElement>(selector);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle();
  };
  /** A browser fires both events when the user picks an option. */
  const choose = async (selector: string, value: string) => {
    const select = field<HTMLSelectElement>(selector);
    select.value = value;
    select.dispatchEvent(new Event('input'));
    select.dispatchEvent(new Event('change'));
    await settle();
  };
  const submit = async (selector = 'form') => {
    element.querySelector(selector)?.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
  };
  const texts = (selector: string) =>
    Array.from(element.querySelectorAll(selector), (node) =>
      node.textContent?.replace(/\s+/g, ' ').trim(),
    );
  const expectRequest = (method: string, url: string) =>
    http.expectOne((req) => req.method === method && req.url === url);
  const toasts = () =>
    TestBed.inject(NotificationStore)
      .toasts()
      .map((toast) => toast.message);

  return {
    fixture,
    element,
    http,
    navigate,
    settle,
    press,
    field,
    type,
    choose,
    submit,
    texts,
    expectRequest,
    toasts,
  };
}

/** Checks that no request was left unanswered, and cleans what the page left behind. */
export function closeTrackerPage(): void {
  TestBed.inject(HttpTestingController).verify();
  localStorage.clear();
  document.getElementById('main')?.remove();
}
