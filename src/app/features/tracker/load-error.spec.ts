import { TestBed } from '@angular/core/testing';
import { axeViolations } from '../../../testing/axe';
import { buttonOf } from '../../../testing/dom';
import { sampleWeek } from '../../../testing/tracker-fixtures';
import { closeTrackerPage, openTrackerPage } from '../../../testing/tracker-page';
import { DayPage } from './day-page';
import { MealPage } from './meal-page';
import { WeekPage } from './week-page';
import { WeeksPage } from './weeks-page';

describe('tracker pages when the weeks cannot be loaded', () => {
  afterEach(() => closeTrackerPage());

  it.each([
    ['weeks', WeeksPage, {}, 'My weeks'],
    ['week', WeekPage, { weekId: 'w1' }, 'Week 48, 2026'],
    ['day', DayPage, { weekId: 'w1', dayId: 'd-mon' }, 'Monday'],
    ['meal', MealPage, { weekId: 'w1', dayId: 'd-mon', mealId: 'm-breakfast' }, 'Breakfast'],
  ])('the %s page explains it, and Try again loads them', async (_, page, inputs, title) => {
    const { element, http, settle, texts } = await openTrackerPage<unknown>(page, {
      inputs,
      loadError: true,
    });
    expect(texts('app-error-state .message')).toEqual(['Could not load your weeks.']);
    expect(await axeViolations(element)).toEqual([]);

    buttonOf(element, 'Try again').click();
    // Not settle() yet: it would wait for this load, which only ends when it is answered.
    TestBed.tick();
    http.expectOne((req) => req.url === '/api/weeks').flush([sampleWeek()]);
    await settle();
    expect(texts('app-error-state')).toEqual([]);
    expect(texts('h1')).toEqual([title]);
  });
});
