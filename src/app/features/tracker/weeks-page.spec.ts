import { TestBed } from '@angular/core/testing';
import { closeTrackerPage, openTrackerPage } from '../../../testing/tracker-page';
import { sampleWeek } from '../../../testing/tracker-fixtures';
import { WeeksPage } from './weeks-page';

const emptyWeek = (numberWeek: number) => ({
  id: `w${numberWeek}`,
  year: 2026,
  numberWeek,
  days: [],
});

describe('WeeksPage', () => {
  /** Opens the page on Wednesday 25 November 2026, in ISO week 48. */
  async function setup(confirmed = true) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 25));
    const page = await openTrackerPage(WeeksPage, {
      weeks: [emptyWeek(5), sampleWeek(), emptyWeek(45)],
      confirmed,
    });
    const weekTitles = () => page.texts('app-week-card h2');
    return { ...page, weekTitles };
  }

  afterEach(() => {
    closeTrackerPage();
    vi.useRealTimers();
  });

  it('lists the weeks of the year, newest first, with their dates and calories', async () => {
    const { element, weekTitles } = await setup();
    expect(weekTitles()).toEqual(['Week 48', 'Week 45', 'Week 5']);

    const card = element.querySelector('app-week-card')?.textContent?.replace(/\s+/g, ' ');
    expect(card).toContain('Mon 23 Nov – Sun 29 Nov');
    expect(card).toContain('2 / 7');
    expect(card).toContain('900 kcal');
    // The average counts the two logged days only.
    expect(card).toContain('450 kcal');
  });

  it('offers the years from the first year of the account to next year', async () => {
    const { texts, field } = await setup();
    expect(texts('#year-select option')).toEqual(['2027', '2026', '2025']);
    expect(field<HTMLSelectElement>('#year-select').value).toBe('2026');
  });

  it('finds weeks by the start of their number', async () => {
    const { type, texts, weekTitles, element } = await setup();
    await type('#week-search', '4');
    expect(weekTitles()).toEqual(['Week 48', 'Week 45']);
    expect(texts('[role="status"]')).toEqual(['2 of 3 weeks in 2026']);

    // 48 has an 8, but does not start with it.
    await type('#week-search', '8');
    expect(weekTitles()).toEqual([]);
    expect(element.textContent).toContain('No week number starts with 8');
  });

  it('suggests the first free week from today', async () => {
    const { field } = await setup();
    // Week 48 already exists.
    expect(field<HTMLInputElement>('#new-week').value).toBe('49');
  });

  it.each([
    ['48', 'Week 48 already exists.'],
    ['54', '2026 has 53 weeks.'],
    ['0', 'Weeks start at 1.'],
    ['2.5', 'Enter a whole number.'],
    ['', 'Enter a week number.'],
  ])('does not create week "%s": %s', async (value, message) => {
    const { type, submit, texts } = await setup();
    await type('#new-week', value);
    await submit();
    // verify() in afterEach checks that no request was sent.
    expect(texts('app-form-field .errors li')).toEqual([message]);
    expect(document.activeElement?.id).toBe('new-week');
  });

  it('creates the week and opens it', async () => {
    const { submit, expectRequest, settle, navigate } = await setup();
    await submit();
    const request = expectRequest('POST', '/api/weeks');
    expect(request.request.body).toEqual({ numberWeek: 49, year: 2026 });
    request.flush(emptyWeek(49));
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/weeks', 'w49']);
  });

  it('deletes a week after asking, and moves the focus to the page', async () => {
    const { press, expectRequest, settle, weekTitles, toasts } = await setup();
    await press('Delete week 45');
    expect(weekTitles()).toEqual(['Week 48', 'Week 5']);
    expect(document.activeElement?.id).toBe('main');

    expectRequest('DELETE', '/api/weeks/w45').flush(null, { status: 204, statusText: '' });
    await settle();
    expect(toasts()).toEqual(['Week 45 deleted.']);
  });

  it('deletes nothing if the user cancels', async () => {
    const { press, weekTitles } = await setup(false);
    await press('Delete week 45');
    expect(weekTitles()).toEqual(['Week 48', 'Week 45', 'Week 5']);
  });

  it('loads another year and remembers it', async () => {
    const { field, type, http, settle, element } = await setup();
    await type('#week-search', '4');
    const year = field<HTMLSelectElement>('#year-select');
    year.value = '2025';
    year.dispatchEvent(new Event('change'));
    // Not settle(): whenStable() would wait for this load, which only ends when it is answered.
    TestBed.tick();
    const load = http.expectOne((req) => req.url === '/api/weeks');
    expect(load.request.params.get('year')).toBe('2025');
    load.flush([]);
    await settle();

    expect(element.textContent).toContain('No weeks in 2025 yet');
    expect(localStorage.getItem('trackbites.year')).toBe('2025');
    // The search was for the other year.
    expect(field<HTMLInputElement>('#week-search').value).toBe('');
  });
});
