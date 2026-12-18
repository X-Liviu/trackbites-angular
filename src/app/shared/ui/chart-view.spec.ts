import { Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Chart, ChartConfiguration } from 'chart.js';
import { ChartView, injectThemeColors } from './chart-view';

function barChart(data: number[]): ChartConfiguration {
  return {
    type: 'bar',
    data: { labels: data.map((_, i) => `Day ${i + 1}`), datasets: [{ label: 'kcal', data }] },
  };
}

@Component({
  imports: [ChartView],
  template: `
    <app-chart-view caption="Calories" summary="Day 1: 100 kcal." [config]="config()">
      <table>
        <tr>
          <td>Day 1</td>
        </tr>
      </table>
    </app-chart-view>
  `,
})
class Host {
  readonly config = signal(barChart([100]));
}

describe('ChartView', () => {
  it('draws the chart, updates the same chart, and destroys it with the view', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const canvas = element.querySelector('canvas')!;

    // Screen readers get the summary instead of the picture, and the table is one click away.
    expect(element.querySelector('figcaption')?.textContent).toBe('Calories');
    expect(canvas.getAttribute('role')).toBe('img');
    expect(canvas.getAttribute('aria-label')).toBe('Day 1: 100 kcal.');
    expect(element.querySelector('details summary')?.textContent).toBe('Show the data as a table');
    expect(element.querySelector('details td')?.textContent).toBe('Day 1');

    const chart = Chart.getChart(canvas);
    expect(chart?.data.datasets[0].data).toEqual([100]);
    // One bar is laid out; the update below must lay out the second one.
    expect(chart?.getDatasetMeta(0).data).toHaveLength(1);

    fixture.componentInstance.config.set({ ...barChart([100, 250]), options: { indexAxis: 'y' } });
    await fixture.whenStable();
    expect(chart?.options.indexAxis).toBe('y');
    expect(Chart.getChart(canvas)).toBe(chart);
    expect(chart?.data.datasets[0].data).toEqual([100, 250]);
    expect(chart?.data.labels).toEqual(['Day 1', 'Day 2']);
    expect(chart?.getDatasetMeta(0).data).toHaveLength(2);

    fixture.destroy();
    expect(Chart.getChart(canvas)).toBeUndefined();
  });
});

describe('injectThemeColors', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('style');
    delete (window as Partial<Window>).matchMedia;
  });

  it('reads design tokens, and again when the system theme changes', () => {
    let listener: ((event: MediaQueryListEvent) => void) | null = null;
    window.matchMedia = (media: string) => {
      expect(media).toBe('(prefers-color-scheme: dark)');
      return {
        matches: true,
        addEventListener: (_: string, fn: typeof listener) => (listener = fn),
        removeEventListener: () => (listener = null),
      } as unknown as MediaQueryList;
    };
    // The system starts in dark mode and then switches to light.
    document.documentElement.style.setProperty('--color-primary', 'lightgreen');

    const token = TestBed.runInInjectionContext(() => injectThemeColors());
    const primary = computed(() => token('--color-primary'));
    expect(primary()).toBe('lightgreen');

    // The light theme changes the token; the theme event makes the computed read it again.
    document.documentElement.style.setProperty('--color-primary', 'green');
    listener!({ matches: false } as MediaQueryListEvent);
    expect(primary()).toBe('green');

    TestBed.resetTestingModule();
    expect(listener).toBeNull();
  });

  it('still reads tokens where there is no matchMedia', () => {
    document.documentElement.style.setProperty('--color-primary', 'green');
    const token = TestBed.runInInjectionContext(() => injectThemeColors());
    expect(token('--color-primary')).toBe('green');
  });
});
