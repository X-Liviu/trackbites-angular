import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Chart, ChartConfiguration } from 'chart.js';
import { ZERO_TOTALS } from '../../../domain/nutrition';
import { ChartView } from '../../../shared/ui/chart-view';
import { DayPoint, WeekCharts } from './week-charts';

const TOKENS = {
  '--color-primary': 'green',
  '--color-danger': 'red',
  '--color-protein': 'teal',
  '--color-carbs': 'orange',
  '--color-fat': 'purple',
};

const DAYS: DayPoint[] = [
  { label: 'Mon', totals: { kcal: 1800.4, protein: 100, carbs: 200, fat: 60 } },
  { label: 'Tue', totals: { kcal: 2400, protein: 50, carbs: 100, fat: 40 } },
];

describe('WeekCharts', () => {
  beforeEach(() => {
    for (const [name, value] of Object.entries(TOKENS)) {
      document.documentElement.style.setProperty(name, value);
    }
  });

  afterEach(() => {
    document.documentElement.removeAttribute('style');
    delete (window as Partial<Window>).matchMedia;
  });

  async function setup(days: DayPoint[], goalKcal = 2000.5) {
    const fixture = TestBed.createComponent(WeekCharts);
    fixture.componentRef.setInput('days', days);
    fixture.componentRef.setInput('goalKcal', goalKcal);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const charts = () =>
      fixture.debugElement
        .queryAll(By.directive(ChartView))
        .map((view) => (view.componentInstance as ChartView).config());
    const rows = (index: number) =>
      Array.from(element.querySelectorAll('table')[index].querySelectorAll('tbody tr'), (row) =>
        Array.from(row.children, (cell) => cell.textContent?.trim()),
      );
    return { fixture, element, charts, rows };
  }

  it('compares each day with the goal, in the picture, the summary and the table', async () => {
    const { element, charts, rows } = await setup(DAYS);
    const [kcal] = charts() as [ChartConfiguration<'bar'>];

    expect(kcal.data.labels).toEqual(['Mon', 'Tue']);
    expect(kcal.data.datasets[0].data).toEqual([1800, 2400]);
    expect(kcal.data.datasets[0]).toMatchObject({ xAxisID: 'x', grouped: false });
    // Only the day above the goal is red.
    expect(kcal.data.datasets[0].backgroundColor).toEqual(['green', 'red']);
    // The goal line goes from edge to edge of its own hidden 0–1 axis.
    expect(kcal.data.datasets[1].data).toEqual([
      { x: 0, y: 2000.5 },
      { x: 1, y: 2000.5 },
    ]);
    expect(kcal.options?.scales?.['goalX']).toMatchObject({ min: 0, max: 1, display: false });
    // In the chart Chart.js built: the bars on the days, the goal line on its own axis.
    const chart = Chart.getChart(element.querySelector('canvas')!)!;
    expect(chart.getDatasetMeta(0).xAxisID).toBe('x');
    expect(chart.getDatasetMeta(1).xAxisID).toBe('goalX');

    expect(element.querySelectorAll('canvas')[0].getAttribute('aria-label')).toBe(
      'Calories per day against a goal of 2001 kcal: Mon 1800 kcal, Tue 2400 kcal. ' +
        'Days above the goal: 1 of 2.',
    );
    expect(rows(0)).toEqual([
      ['Mon', '1,800', '2,001'],
      ['Tue', '2,400', '2,001'],
    ]);
  });

  it('does not count a day right at the goal as above it', async () => {
    const { element, charts } = await setup(
      [{ label: 'Mon', totals: { ...ZERO_TOTALS, kcal: 2000 } }],
      2000,
    );
    const [kcal] = charts() as [ChartConfiguration<'bar'>];
    expect(kcal.data.datasets[0].backgroundColor).toEqual(['green']);
    expect(element.querySelector('canvas')?.getAttribute('aria-label')).toContain(
      'Days above the goal: 0 of 1.',
    );
  });

  it("shows where the week's energy came from", async () => {
    const { element, charts, rows } = await setup(DAYS);
    const split = charts()[1] as ChartConfiguration<'doughnut'>;

    // 150 g protein (600 kcal), 300 g carbs (1200 kcal), 100 g fat (900 kcal).
    expect(split.data.datasets[0].data).toEqual([22, 44, 33]);
    expect(split.data.datasets[0].backgroundColor).toEqual(['teal', 'orange', 'purple']);
    expect(element.querySelectorAll('canvas')[1].getAttribute('aria-label')).toBe(
      'Energy split of the week: protein 22%, carbohydrates 44%, fat 33%.',
    );
    expect(rows(1)).toEqual([
      ['Protein', '150 g', '22%'],
      ['Carbohydrates', '300 g', '44%'],
      ['Fat', '100 g', '33%'],
    ]);
  });

  it('says so instead of drawing an empty split when there are no macros', async () => {
    const { element, charts } = await setup([{ label: 'Mon', totals: ZERO_TOTALS }]);
    expect(charts()).toHaveLength(1);
    expect(element.textContent).toContain('No macros yet');
  });

  it('draws again with the dark colours when the system theme changes', async () => {
    let listener: ((event: MediaQueryListEvent) => void) | undefined;
    window.matchMedia = () =>
      ({
        matches: false,
        addEventListener: (_: string, fn: typeof listener) => (listener = fn),
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList;
    const { fixture, charts } = await setup(DAYS);

    document.documentElement.style.setProperty('--color-primary', 'lightgreen');
    listener!({ matches: true } as MediaQueryListEvent);
    await fixture.whenStable();

    const [kcal] = charts() as [ChartConfiguration<'bar'>];
    expect(kcal.data.datasets[0].backgroundColor).toEqual(['lightgreen', 'red']);
  });
});
