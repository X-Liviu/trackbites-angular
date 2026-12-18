import { WEEKDAYS } from '../../domain/iso-week';
import { axeViolations } from '../../../testing/axe';
import { sampleWeek } from '../../../testing/tracker-fixtures';
import { closeTrackerPage, openTrackerPage } from '../../../testing/tracker-page';
import { WeekDto } from './data/tracker.dto';
import { WeekPage } from './week-page';

/** Week 48 with the given days and no meals. */
function weekWithDays(names: readonly string[]): WeekDto {
  const days = names.map((name) => ({ id: `d-${name}`, name, week: 'w1', meals: [] }));
  return { id: 'w1', year: 2026, numberWeek: 48, days };
}

describe('WeekPage', () => {
  async function setup(options: { weekId?: string; weeks?: WeekDto[]; confirmed?: boolean } = {}) {
    const { weekId = 'w1', ...rest } = options;
    const page = await openTrackerPage(WeekPage, { ...rest, inputs: { weekId } });
    const dayNames = () => page.texts('app-day-card h3');
    return { ...page, dayNames };
  }

  afterEach(() => closeTrackerPage());

  it('shows the week, where it is, and its days in order with their totals', async () => {
    const { element, texts, dayNames } = await setup();
    expect(texts('h1')).toEqual(['Week 48, 2026']);
    expect(element.querySelector('.page-header p')?.textContent).toContain(
      'Monday 23 Nov – Sunday 29 Nov',
    );
    expect(texts('app-breadcrumbs a')).toEqual(['Weeks']);
    expect(texts('app-breadcrumbs [aria-current="page"]')).toEqual(['Week 48']);

    const summary = element.querySelector('.summary')?.textContent?.replace(/\s+/g, ' ');
    expect(summary).toContain('Goals for 2 logged days · average 450 kcal per day');
    // The default goals (2000 kcal, 120 g protein, 230 g carbs, 70 g fat) times 2 days.
    expect(texts('app-goal-progress .value')).toEqual([
      '900 / 4,000 kcal (23%)',
      '7 / 240 g (3%)',
      '30 / 460 g (7%)',
      '3 / 140 g (2%)',
    ]);
    expect(element.querySelector('.goals-link a')?.getAttribute('href')).toBe('/goals');

    expect(dayNames()).toEqual(['Monday', 'Tuesday']);
    expect(element.querySelector('app-day-card a')?.getAttribute('href')).toBe('/weeks/w1/d-mon');
    const [monday, tuesday] = texts('app-day-card');
    expect(monday).toContain('23 November');
    expect(monday).toContain('300 kcal');
    expect(monday).toContain('2 meals');
    expect(monday).not.toContain('cheat meal');
    expect(tuesday).toContain('1 meal');
    expect(tuesday).toContain('cheat meal');
  });

  it('charts each logged day against the daily goal', async () => {
    const { element } = await setup();
    expect(element.querySelector('#charts-title')?.textContent).toBe('Charts');
    const firstTable = element.querySelector('app-week-charts table')!;
    const rows = Array.from(firstTable.querySelectorAll('tbody tr'), (row) =>
      Array.from(row.children, (cell) => cell.textContent?.trim()),
    );
    expect(rows).toEqual([
      ['Mon', '300', '2,000'],
      ['Tue', '600', '2,000'],
    ]);
  });

  it('has no charts for a week without days', async () => {
    const { element } = await setup({ weeks: [weekWithDays([])] });
    expect(element.querySelector('#charts-title')).toBeNull();
  });

  it('offers only the free weekdays and adds the one picked', async () => {
    const { texts, choose, press, expectRequest, settle, dayNames, field, toasts } = await setup();
    expect(texts('.add-day option')).toEqual([
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]);

    await choose('Day to add', 'Friday');
    await press('Add day');
    const request = expectRequest('POST', '/api/weeks/w1');
    expect(request.request.body).toEqual({ name: 'Friday' });
    const updated = sampleWeek();
    updated.days.push({ id: 'd-fri', name: 'Friday', week: 'w1', meals: [] });
    request.flush(updated);
    await settle();

    expect(dayNames()).toEqual(['Monday', 'Tuesday', 'Friday']);
    expect(toasts()).toEqual(['Friday added.']);
    expect(field('Day to add').value).toBe('Wednesday');
  });

  it('hides the form once the 7 days exist, and moves the focus to the page', async () => {
    const sixDays = WEEKDAYS.slice(0, 6);
    const { press, expectRequest, settle, element } = await setup({
      weeks: [weekWithDays(sixDays)],
    });
    await press('Add day');
    expectRequest('POST', '/api/weeks/w1').flush(weekWithDays(WEEKDAYS));
    await settle();

    expect(element.querySelector('.add-day')).toBeNull();
    expect(element.textContent).toContain('All 7 days are logged.');
    expect(document.activeElement?.id).toBe('main');
  });

  it('deletes a day after asking, and moves the focus to the page', async () => {
    const { press, expectRequest, settle, dayNames, toasts } = await setup();
    await press('Delete Tuesday');
    expect(dayNames()).toEqual(['Monday']);
    expect(document.activeElement?.id).toBe('main');

    expectRequest('DELETE', '/api/weeks/w1/d-tue').flush(null, { status: 204, statusText: '' });
    await settle();
    expect(toasts()).toEqual(['Tuesday deleted.']);
  });

  it('goes back to the weeks list when the week is deleted', async () => {
    const { press, expectRequest, settle, navigate, toasts } = await setup();
    await press('Delete week');
    expect(navigate).toHaveBeenCalledWith(['/weeks']);

    expectRequest('DELETE', '/api/weeks/w1').flush(null, { status: 204, statusText: '' });
    await settle();
    expect(toasts()).toEqual(['Week 48 deleted.']);
  });

  it('deletes nothing if the user cancels', async () => {
    const { press, navigate, dayNames } = await setup({ confirmed: false });
    await press('Delete Tuesday');
    await press('Delete week');
    expect(dayNames()).toEqual(['Monday', 'Tuesday']);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('breaks no accessibility rule', async () => {
    const { element } = await setup();
    expect(await axeViolations(element)).toEqual([]);
  });

  it('says so when the week does not exist in the loaded year', async () => {
    const { texts } = await setup({ weekId: 'w-other' });
    expect(texts('h1')).toEqual(['Week not found']);
    expect(texts('a')).toEqual(['Back to my weeks']);
  });
});
