import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { ChartConfiguration } from 'chart.js';
import { macroEnergySplit, sumTotals, Totals } from '../../../domain/nutrition';
import { ChartView, injectThemeColors } from '../../../shared/ui/chart-view';

export interface DayPoint {
  label: string;
  totals: Totals;
}

/** Calories per day against the goal, and the week's macro energy split. */
@Component({
  selector: 'app-week-charts',
  imports: [ChartView, DecimalPipe],
  template: `
    <div class="charts">
      <section class="card">
        <app-chart-view caption="Calories per day" [summary]="kcalSummary()" [config]="kcalChart()">
          <table>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">kcal</th>
                <th scope="col">Goal</th>
              </tr>
            </thead>
            <tbody>
              @for (day of days(); track day.label) {
                <tr>
                  <th scope="row">{{ day.label }}</th>
                  <td>{{ day.totals.kcal | number: '1.0-0' }}</td>
                  <td>{{ goalKcal() | number: '1.0-0' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </app-chart-view>
      </section>
      <section class="card">
        @if (hasMacros()) {
          <app-chart-view
            caption="Where the week's energy came from"
            [summary]="splitSummary()"
            [config]="splitChart()"
            [height]="220"
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">Macro</th>
                  <th scope="col">Grams</th>
                  <th scope="col">Share of energy</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Protein</th>
                  <td>{{ weekTotals().protein | number: '1.0-0' }} g</td>
                  <td>{{ split().protein }}%</td>
                </tr>
                <tr>
                  <th scope="row">Carbohydrates</th>
                  <td>{{ weekTotals().carbs | number: '1.0-0' }} g</td>
                  <td>{{ split().carbs }}%</td>
                </tr>
                <tr>
                  <th scope="row">Fat</th>
                  <td>{{ weekTotals().fat | number: '1.0-0' }} g</td>
                  <td>{{ split().fat }}%</td>
                </tr>
              </tbody>
            </table>
          </app-chart-view>
        } @else {
          <!-- Same look as the chart caption, so both cards start the same way. -->
          <p class="caption">Where the week's energy came from</p>
          <p class="muted">No macros yet: log foods from your catalog to see the split.</p>
        }
        <p class="muted note">One-off foods only have calories, so they do not count here.</p>
      </section>
    </div>
  `,
  styles: `
    .charts {
      display: grid;
      gap: var(--space-4);
    }
    /* Grid items default to min-width: auto, so a canvas would push the column wider. */
    .charts > * {
      min-width: 0;
    }
    @media (min-width: 52rem) {
      .charts {
        grid-template-columns: 3fr 2fr;
      }
    }
    .caption {
      font-weight: 700;
      margin: 0 0 var(--space-2);
    }
    table {
      border-collapse: collapse;
      width: 100%;
    }
    th,
    td {
      text-align: left;
      padding: var(--space-1) var(--space-2);
      border-bottom: 1px solid var(--color-border);
    }
    .note {
      font-size: 0.85rem;
      margin: var(--space-2) 0 0;
    }
  `,
})
export class WeekCharts {
  readonly days = input.required<readonly DayPoint[]>();
  readonly goalKcal = input.required<number>();

  private readonly token = injectThemeColors();
  /** The theme colours, read again when the system switches between light and dark. */
  private readonly colors = computed(() => ({
    text: this.token('--color-text-muted'),
    grid: this.token('--color-border'),
    surface: this.token('--color-surface'),
    bar: this.token('--color-primary'),
    overGoal: this.token('--color-danger'),
    protein: this.token('--color-protein'),
    carbs: this.token('--color-carbs'),
    fat: this.token('--color-fat'),
  }));

  protected readonly weekTotals = computed(() => sumTotals(this.days().map((d) => d.totals)));
  protected readonly split = computed(() => macroEnergySplit(this.weekTotals()));
  protected readonly hasMacros = computed(() => {
    const { protein, carbs, fat } = this.split();
    return protein + carbs + fat > 0;
  });

  protected readonly kcalSummary = computed(() => {
    const goal = Math.round(this.goalKcal());
    const days = this.days();
    const over = days.filter((d) => d.totals.kcal > this.goalKcal()).length;
    const list = days.map((d) => `${d.label} ${Math.round(d.totals.kcal)} kcal`).join(', ');
    return `Calories per day against a goal of ${goal} kcal: ${list}. Days above the goal: ${over} of ${days.length}.`;
  });

  protected readonly splitSummary = computed(() => {
    const { protein, carbs, fat } = this.split();
    return `Energy split of the week: protein ${protein}%, carbohydrates ${carbs}%, fat ${fat}%.`;
  });

  protected readonly kcalChart = computed<ChartConfiguration>(() => {
    const days = this.days();
    const goal = this.goalKcal();
    const colors = this.colors();
    return {
      type: 'bar',
      data: {
        labels: days.map((d) => d.label),
        datasets: [
          {
            type: 'bar',
            label: 'kcal eaten',
            // With two x axes, both must be set by hand: otherwise Chart.js may put the bars
            // on the goal axis, and makes room for a second bar next to each one.
            xAxisID: 'x',
            grouped: false,
            data: days.map((d) => Math.round(d.totals.kcal)),
            // A day above the goal gets the danger colour; the summary and table say it too.
            backgroundColor: days.map((d) => (d.totals.kcal > goal ? colors.overGoal : colors.bar)),
            borderRadius: 6,
            // A week with one or two days would otherwise get very wide bars.
            maxBarThickness: 72,
          },
          {
            // On its own hidden 0–1 axis, so the line crosses the whole chart,
            // even when only one day is logged (a one-point line would not show).
            type: 'line',
            label: 'Daily goal',
            data: [
              { x: 0, y: goal },
              { x: 1, y: goal },
            ],
            xAxisID: 'goalX',
            borderColor: colors.carbs,
            borderDash: [6, 4],
            pointRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        scales: {
          x: { ticks: { color: colors.text }, grid: { display: false } },
          goalX: { type: 'linear', display: false, min: 0, max: 1 },
          y: { beginAtZero: true, ticks: { color: colors.text }, grid: { color: colors.grid } },
        },
        plugins: { legend: { labels: { color: colors.text } } },
      },
    };
  });

  protected readonly splitChart = computed<ChartConfiguration>(() => {
    const { protein, carbs, fat } = this.split();
    const colors = this.colors();
    return {
      type: 'doughnut',
      data: {
        labels: ['Protein', 'Carbohydrates', 'Fat'],
        datasets: [
          {
            data: [protein, carbs, fat],
            backgroundColor: [colors.protein, colors.carbs, colors.fat],
            borderColor: colors.surface,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: colors.text } },
          tooltip: { callbacks: { label: (item) => `${item.label}: ${item.parsed}%` } },
        },
      },
    };
  });
}
