import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NotificationStore } from '../app/core/notifications/notification.store';
import { CatalogFood } from '../app/features/catalog/data/catalog.models';
import { WeekDto } from '../app/features/tracker/data/tracker.dto';
import { ConfirmService } from '../app/shared/ui/confirm-dialog';
import { buttonOf, fieldOf, nextTask, textOf, typeIn } from './dom';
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
  /** The API fails to send the weeks. */
  loadError?: boolean;
}

export async function openTrackerPage<T>(component: Type<T>, options: PageOptions = {}) {
  const { weeks = [sampleWeek()], catalog = [OATS], inputs = {}, confirmed = true } = options;
  const { loadError = false } = options;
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
    await nextTask();
    await fixture.whenStable();
  };

  TestBed.tick();
  http.expectOne('/api/my-aliments').flush(catalog);
  const load = http.expectOne((req) => req.url === '/api/weeks');
  if (loadError) load.flush(null, { status: 500, statusText: 'Server Error' });
  else load.flush(weeks);
  await settle();

  /** Presses the button that a screen reader would call like this, e.g. "Delete week 48". */
  const press = async (name: string) => {
    buttonOf(element, name).click();
    await settle();
  };
  const field = (label: string) => fieldOf(element, label);
  const type = async (label: string, value: string) => {
    typeIn(field(label), value);
    await settle();
  };
  /** Clicks a checkbox or a radio button. */
  const check = async (label: string) => {
    field(label).click();
    await settle();
  };
  /** A browser fires both events when the user picks an option. */
  const choose = async (label: string, value: string) => {
    const select = field(label);
    select.value = value;
    select.dispatchEvent(new Event('input'));
    select.dispatchEvent(new Event('change'));
    await settle();
  };
  const texts = (selector: string) =>
    Array.from(element.querySelectorAll(selector), (node) => textOf(node));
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
    check,
    choose,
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
