import { DOCUMENT } from '@angular/common';
import {
  afterRenderEffect,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  DoughnutController,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';

// Register only what the app draws, so the rest of Chart.js is tree-shaken.
Chart.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
);

/**
 * Gives a function that reads a design token (such as '--color-primary'), so a chart uses the
 * same colours as the page. A canvas does not follow CSS on its own: a computed() that reads
 * tokens with it runs again when the system switches between light and dark mode.
 * Must be called where inject() works (a field or the constructor).
 */
export function injectThemeColors(): (token: string) => string {
  const document = inject(DOCUMENT);
  const view = document.defaultView;
  // matchMedia is missing outside a real browser (the jsdom of the tests).
  const query = view?.matchMedia?.('(prefers-color-scheme: dark)');
  const dark = signal(query?.matches ?? false);
  if (query) {
    const onChange = (event: MediaQueryListEvent) => dark.set(event.matches);
    query.addEventListener('change', onChange);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', onChange));
  }
  return (token) => {
    dark(); // Read so the caller depends on the theme.
    return view?.getComputedStyle(document.documentElement).getPropertyValue(token).trim() ?? '';
  };
}

/**
 * The only place that knows about Chart.js. The canvas is an image for screen
 * readers (with a text summary), and the projected table shows the same data
 * for anyone who prefers numbers.
 */
@Component({
  selector: 'app-chart-view',
  template: `
    <figure>
      <figcaption>{{ caption() }}</figcaption>
      <div class="canvas" [style.height.px]="height()">
        <canvas #canvas role="img" [attr.aria-label]="summary()"></canvas>
      </div>
      <details>
        <summary>Show the data as a table</summary>
        <ng-content />
      </details>
    </figure>
  `,
  styles: `
    figure {
      margin: 0;
    }
    figcaption {
      font-weight: 700;
      margin-bottom: var(--space-2);
    }
    .canvas {
      position: relative;
      width: 100%;
    }
    details {
      margin-top: var(--space-2);
      font-size: 0.9rem;
    }
    summary {
      cursor: pointer;
      color: var(--color-primary);
      font-weight: 600;
    }
  `,
})
export class ChartView {
  readonly config = input.required<ChartConfiguration>();
  readonly caption = input.required<string>();
  /** Text alternative read instead of the canvas. */
  readonly summary = input.required<string>();
  readonly height = input(260);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart: Chart | null = null;

  constructor() {
    // Runs after the canvas is in the page, and again whenever the config changes.
    afterRenderEffect(() => {
      const config = this.config();
      if (this.chart) {
        // Update the chart in place instead of building a new one.
        this.chart.data = config.data;
        this.chart.options = config.options ?? {};
        this.chart.update();
      } else {
        this.chart = new Chart(this.canvas().nativeElement, config);
      }
    });
    inject(DestroyRef).onDestroy(() => this.chart?.destroy());
  }
}
